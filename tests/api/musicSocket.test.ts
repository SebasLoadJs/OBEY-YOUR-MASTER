import { createServer } from "node:http";
import { type AddressInfo } from "node:net";
import { Hono } from "hono";
import { io, type Socket } from "socket.io-client";
import { type ApiBindings } from "@api/context";
import { attachMusicSocket } from "@api/musicSocket";
import { type TestifyClient } from "@core/client";
import { type MusicPlayerSnapshot } from "@testify/shared";

const FIRST = "900000000000000001";
const SECOND = "900000000000000002";

function snapshot(guildId: string, revision = 1): MusicPlayerSnapshot {
	return {
		guildId,
		sessionId: `session-${guildId}`,
		revision,
		status: "playing",
		active: true,
		updatedAt: Date.now(),
		voiceChannelId: null,
		textChannelId: null,
		current: {
			title: `Song ${guildId}`,
			author: "Artist",
			uri: null,
			artworkUrl: null,
			length: 60_000,
			elapsed: 1_000,
			sourceName: "test",
		},
		queue: [],
		queueTotal: 0,
		paused: false,
		volume: 100,
		loop: "none",
		playbackId: `playback-${guildId}`,
	};
}

function connected(socket: Socket): Promise<void> {
	return new Promise((resolve, reject) => {
		socket.once("connect", resolve);
		socket.once("connect_error", reject);
		socket.connect();
	});
}

function nextState(socket: Socket): Promise<MusicPlayerSnapshot> {
	return new Promise((resolve) => socket.once("music:state", resolve));
}

describe("music Socket.IO transport", () => {
	it("authorizes each guild, uses WebSocket, isolates rooms, and sends a fresh state on reconnect", async () => {
		const states = new Map([
			[FIRST, snapshot(FIRST)],
			[SECOND, snapshot(SECOND)],
		]);
		const listeners = new Set<(state: MusicPlayerSnapshot) => void>();
		const engine = {
			snapshot: (guildId: string) => states.get(guildId)!,
			subscribe: (listener: (state: MusicPlayerSnapshot) => void) => {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
		};
		const app = new Hono<ApiBindings>();
		app.post("/api/guilds/:guildId/music/player/socket-authorize", (context) => {
			const guildId = context.req.param("guildId");
			return states.has(guildId) &&
				context.req.header("cookie") === "dash_session=valid" &&
				context.req.header("x-csrf-token") === "valid-csrf"
				? context.body(null, 204)
				: context.body(null, 403);
		});
		const server = createServer();
		const hub = attachMusicSocket(server, app, { musicEngine: engine } as unknown as TestifyClient);
		await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
		const address = server.address() as AddressInfo;
		const url = `http://127.0.0.1:${String(address.port)}`;
		const sockets: Socket[] = [];
		const open = (guildId: string, csrf = "valid-csrf") => {
			const socket = io(url, {
				autoConnect: false,
				forceNew: true,
				reconnection: false,
				transports: ["websocket"],
				auth: { guildId, csrf },
				extraHeaders: { cookie: "dash_session=valid" },
			});
			sockets.push(socket);
			return socket;
		};

		try {
			const first = open(FIRST);
			const firstState = nextState(first);
			await connected(first);
			expect((await firstState).guildId).toBe(FIRST);
			expect(first.io.engine.transport.name).toBe("websocket");

			const second = open(SECOND);
			const secondState = nextState(second);
			await connected(second);
			expect((await secondState).guildId).toBe(SECOND);
			const tick = await new Promise<{ guildId: string }>((resolve) => first.once("music:tick", resolve));
			expect(tick.guildId).toBe(FIRST);

			const leaked: string[] = [];
			first.on("music:state", (state: MusicPlayerSnapshot) => leaked.push(state.guildId));
			const updatedSecond = nextState(second);
			const latest = snapshot(SECOND, 2);
			states.set(SECOND, latest);
			for (const listener of listeners) listener(latest);
			expect((await updatedSecond).revision).toBe(2);
			expect(leaked).toEqual([]);

			const rejected = open(FIRST, "wrong");
			const refused = new Promise<Error>((resolve) => rejected.once("connect_error", resolve));
			rejected.connect();
			expect((await refused).message).toBe("unauthorized");

			first.disconnect();
			const restored = open(FIRST);
			const restoredState = nextState(restored);
			await connected(restored);
			expect((await restoredState).guildId).toBe(FIRST);
		} finally {
			for (const socket of sockets) socket.disconnect();
			await hub.close();
		}
	}, 10_000);
});
