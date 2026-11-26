import { type Server as HttpServer } from "node:http";
import { type Hono } from "hono";
import { Server as SocketServer } from "socket.io";
import { type ApiBindings } from "@api/context";
import { type TestifyClient } from "@core/client";
import { type MusicPlayerSnapshot, type MusicPlayerTick } from "@testify/shared";

const GUILD_ID = /^\d{17,20}$/;
const AUTHORIZE_EVERY_MS = 30_000;

export function musicTick(snapshot: MusicPlayerSnapshot): MusicPlayerTick | null {
	if (snapshot.status !== "playing" || snapshot.current === null || snapshot.playbackId === undefined) return null;
	return {
		guildId: snapshot.guildId,
		sessionId: snapshot.sessionId,
		revision: snapshot.revision,
		playbackId: snapshot.playbackId,
		updatedAt: Date.now(),
		elapsed: snapshot.current.elapsed,
		length: snapshot.current.length,
		status: snapshot.status,
		paused: snapshot.paused,
		clockRunning: true,
		playbackRate: 1,
	};
}

/** The dashboard's existing HTTP middleware remains the authority for each socket subscription. */
export function attachMusicSocket(
	server: HttpServer,
	app: Hono<ApiBindings>,
	client: TestifyClient,
): {
	close(): Promise<void>;
} {
	const io = new SocketServer(server, {
		path: "/socket.io",
		serveClient: false,
		transports: ["websocket"],
		maxHttpBufferSize: 1_024,
	});
	const engine = client.musicEngine;
	const guildBySocket = new WeakMap<object, string>();

	async function authorized(guildId: string, cookie: string, csrf: string, remoteAddress?: string): Promise<boolean> {
		if (!GUILD_ID.test(guildId) || !cookie || !csrf) return false;
		try {
			const response = await app.request(
				`/api/guilds/${guildId}/music/player/socket-authorize`,
				{
					method: "POST",
					headers: {
						cookie,
						"x-csrf-token": csrf,
						...(remoteAddress ? { "x-forwarded-for": remoteAddress } : {}),
					},
				},
				remoteAddress ? { incoming: { socket: { remoteAddress } } } : undefined,
			);
			return response.status === 204;
		} catch {
			return false;
		}
	}

	io.use((socket, next) => {
		const auth = socket.handshake.auth as Record<string, unknown>;
		const guildId = auth.guildId;
		const csrf = auth.csrf;
		const cookie = socket.handshake.headers.cookie ?? "";
		const remoteAddress = socket.handshake.address;
		if (typeof guildId !== "string" || typeof csrf !== "string") return next(new Error("unauthorized"));
		void authorized(guildId, cookie, csrf, remoteAddress).then((allowed) => {
			if (!allowed) return next(new Error("unauthorized"));
			guildBySocket.set(socket, guildId);
			return next();
		});
	});

	io.on("connection", (socket) => {
		const guildId = guildBySocket.get(socket);
		if (!engine || !guildId) {
			socket.disconnect(true);
			return;
		}
		void socket.join(`music:${guildId}`);
		socket.emit("music:state", engine.snapshot(guildId));

		const recheck = setInterval(() => {
			const csrf = (socket.handshake.auth as Record<string, unknown>).csrf;
			void authorized(
				guildId,
				socket.handshake.headers.cookie ?? "",
				typeof csrf === "string" ? csrf : "",
				socket.handshake.address,
			).then((allowed) => {
				if (!allowed) socket.disconnect(true);
			});
		}, AUTHORIZE_EVERY_MS);
		socket.on("disconnect", () => clearInterval(recheck));
	});

	const unsubscribe = engine?.subscribe((snapshot) => {
		io.to(`music:${snapshot.guildId}`).emit("music:state", snapshot);
	});
	const ticks = setInterval(() => {
		if (!engine) return;
		for (const [room, members] of io.sockets.adapter.rooms) {
			if (!room.startsWith("music:") || members.size === 0) continue;
			const guildId = room.slice("music:".length);
			const tick = musicTick(engine.snapshot(guildId));
			if (tick) io.to(room).emit("music:tick", tick);
		}
	}, 1_000);

	return {
		close: async () => {
			clearInterval(ticks);
			unsubscribe?.();
			await io.close();
		},
	};
}
