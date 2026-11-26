import { Hono } from "hono";
import {
	FeatureUnavailableError,
	NoEligibleNodeError,
	type Node as MusicNode,
	PlayerOperationCancelledError,
} from "nyxlink";
import { z } from "zod";
import { auditSettings } from "@api/audit";
import { type ApiBindings, guildIdOf, guildOf } from "@api/context";
import { ApiProblem, badRequest } from "@api/errors";
import { requireGuild } from "@api/middleware/session";
import { parseBody } from "@api/validate";
import {
	addTrackToPlaylist,
	deleteUserPlaylist,
	listGuildHistory,
	listLikedSongs,
	listUserPlaylists,
	toggleLikedSong,
} from "@database/repositories/musicLibraryRepository";
import {
	applyMusicSettings,
	fetchTrackLyrics,
	MUSIC_FILTER_PRESETS,
	type MusicEngine,
	readMusicSettings,
} from "@lib/music";
import { type MusicPlayerSnapshot, type MusicPlayerTrack, musicPatch } from "@testify/shared";

const libraryTrackSchema = z.object({
	trackId: z.string().trim().min(1).max(500),
	uri: z.string().trim().max(500).default(""),
	title: z.string().trim().min(1).max(300),
	author: z.string().trim().max(300).default(""),
	artworkUrl: z.string().trim().max(500).nullable().default(null),
	length: z.number().nonnegative().default(0),
	sourceName: z.string().trim().max(60).default("unknown"),
});

const playlistAddSchema = z.object({
	name: z.string().trim().min(1).max(80),
	track: libraryTrackSchema,
});

function requireUserId(context: Parameters<typeof guildIdOf>[0]): string {
	const userId = context.get("session")?.userId;
	if (!userId) throw new ApiProblem(401, "unauthenticated", "Sign in to manage your music library.");
	return userId;
}

const playerActionSchema = z.discriminatedUnion("action", [
	z.object({
		action: z.literal("play"),
		query: z.string().trim().min(1).max(500),
		source: z.string().trim().min(1).max(40).optional(),
		voiceChannelId: z.string().trim().min(1).optional(),
		next: z.boolean().optional(),
	}),
	z.object({ action: z.literal("pause") }),
	z.object({ action: z.literal("resume") }),
	z.object({ action: z.literal("skip") }),
	z.object({ action: z.literal("previous") }),
	z.object({ action: z.literal("stop") }),
	z.object({ action: z.literal("shuffle") }),
	z.object({ action: z.literal("clear") }),
	z.object({ action: z.literal("loop"), mode: z.enum(["none", "track", "queue"]) }),
	z.object({ action: z.literal("remove"), position: z.number().int().min(1).max(500) }),
	z.object({ action: z.literal("volume"), percent: z.number().int().min(0).max(200) }),
	z.object({ action: z.literal("seek"), position: z.number().int().min(0) }),
	z.object({ action: z.literal("replay") }),
	z.object({ action: z.literal("jump"), position: z.number().int().min(1).max(500) }),
	z.object({
		action: z.literal("move"),
		from: z.number().int().min(1).max(500),
		to: z.number().int().min(1).max(500),
	}),
	z.object({ action: z.literal("autoplay"), enabled: z.boolean().optional() }),
	z.object({ action: z.literal("filter"), preset: z.enum(MUSIC_FILTER_PRESETS) }),
	z.object({ action: z.literal("speed"), rate: z.number().min(0.5).max(2) }),
	z.object({ action: z.literal("pitch"), rate: z.number().min(0.5).max(2) }),
]);

function requireEngine(client: ApiBindings["Variables"]["client"]): MusicEngine {
	if (!client.musicEngine) {
		throw new ApiProblem(503, "music_unavailable", "Audio nodes are not configured on this bot.");
	}
	return client.musicEngine;
}

function mapEngineError(error: unknown): ApiProblem {
	if (error instanceof ApiProblem) return error;
	if (error instanceof FeatureUnavailableError) {
		return new ApiProblem(409, "feature_unavailable", "This audio feature is not supported by the active audio node.");
	}
	if (error instanceof NoEligibleNodeError) {
		return new ApiProblem(503, "no_audio_node", "No healthy audio node is available right now.");
	}
	if (error instanceof PlayerOperationCancelledError) {
		return new ApiProblem(409, "operation_cancelled", "That playback action was superseded by a newer request.");
	}
	const code = error instanceof Error ? error.message : "music_action_failed";
	if (
		code === "music_no_player" ||
		code === "music_not_playing" ||
		code === "music_no_previous_track" ||
		code === "music_mix_unavailable"
	) {
		return new ApiProblem(409, code, "No active audio player for this server.");
	}
	if (code === "music_other_voice_channel") {
		return new ApiProblem(409, code, "The bot is already playing in another voice channel.");
	}
	if (code === "music_no_results" || code === "music_no_matches") {
		return new ApiProblem(404, code, "No playable tracks matched that query.");
	}
	if (code.includes("Voice connection timed out") || code.includes("VOICE_CONNECT_FAILED")) {
		return new ApiProblem(
			504,
			"voice_connection_timeout",
			"Could not connect to the voice channel in time. Check channel permissions.",
		);
	}
	if (
		code === "music_invalid_query" ||
		code === "music_queue_invalid" ||
		code === "music_volume_invalid" ||
		code === "music_seek_invalid" ||
		code === "music_position_invalid" ||
		code === "music_already_paused" ||
		code === "music_not_paused"
	) {
		return new ApiProblem(400, code, "That player action is not valid for the current state.");
	}
	return new ApiProblem(502, code, "The audio node could not complete that request.");
}

function normalizeSearchTracks(result: unknown): MusicPlayerTrack[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks)) {
		return [];
	}
	const tracks: MusicPlayerTrack[] = [];
	for (const raw of result.tracks.slice(0, 20) as unknown[]) {
		if (typeof raw !== "object" || raw === null) continue;
		const item = raw as {
			title?: unknown;
			author?: unknown;
			uri?: unknown;
			artworkUrl?: unknown;
			duration?: unknown;
			sourceName?: unknown;
			info?: {
				title?: unknown;
				author?: unknown;
				uri?: unknown;
				artworkUrl?: unknown;
				length?: unknown;
				sourceName?: unknown;
			};
		};
		const title = typeof item.title === "string" ? item.title : item.info?.title;
		const author = typeof item.author === "string" ? item.author : item.info?.author;
		const uri = typeof item.uri === "string" || item.uri === null ? item.uri : (item.info?.uri ?? null);
		const artworkUrl =
			typeof item.artworkUrl === "string" || item.artworkUrl === null
				? item.artworkUrl
				: (item.info?.artworkUrl ?? null);
		const length = typeof item.duration === "number" ? item.duration : (item.info?.length ?? 0);
		const sourceName = typeof item.sourceName === "string" ? item.sourceName : (item.info?.sourceName ?? "unknown");
		if (typeof title !== "string") continue;
		tracks.push({
			title,
			author: typeof author === "string" ? author : "",
			uri: typeof uri === "string" ? uri : null,
			artworkUrl: typeof artworkUrl === "string" ? artworkUrl : null,
			length: typeof length === "number" && Number.isFinite(length) ? Math.max(0, length) : 0,
			elapsed: 0,
			sourceName: typeof sourceName === "string" ? sourceName : "unknown",
		});
	}
	return tracks;
}

export const music = new Hono<ApiBindings>();

music.use("*", requireGuild);

music.get("/", async (context) => context.json(await readMusicSettings(guildIdOf(context))));

music.patch("/", async (context) => {
	const guildId = guildIdOf(context);
	const body = await parseBody(context, musicPatch);
	const before = await readMusicSettings(guildId);

	const settings = await applyMusicSettings(guildId, body, context.get("session")?.userId ?? null);
	const engine = context.get("client").musicEngine;
	if (engine) {
		if (body.sponsorBlock !== undefined) {
			await engine.setSponsorBlock(guildId, settings.sponsorBlock).catch(() => undefined);
		}
		if (body.loudnessNormalizer !== undefined) {
			await engine.setLoudnessNormalizer(guildId, settings.loudnessNormalizer).catch(() => undefined);
		}
		if (body.fadingEnabled !== undefined) {
			await engine.setFading(guildId, settings.fadingEnabled).catch(() => undefined);
		}
		if (body.crossfadeEnabled !== undefined) {
			await engine.setCrossfade(guildId, settings.crossfadeEnabled).catch(() => undefined);
		}
	}
	await auditSettings(context, { action: "music.update", summary: summaryOf(body), before, after: settings });

	return context.json(settings);
});

music.get("/player", (context) => {
	const engine = requireEngine(context.get("client"));
	return context.json(engine.snapshot(guildIdOf(context)));
});

/** Socket.IO checks this route with the caller's cookies and CSRF token before joining a guild room. */
music.post("/player/socket-authorize", (context) => {
	requireEngine(context.get("client"));
	return context.body(null, 204);
});

music.get("/player/search", async (context) => {
	const client = context.get("client");
	if (client.musicManager === null) {
		throw new ApiProblem(503, "music_unavailable", "Audio nodes are not configured on this bot.");
	}
	const query = context.req.query("q")?.trim() ?? "";
	if (query.length === 0 || query.length > 500) {
		throw badRequest("Provide a search query between 1 and 500 characters.");
	}
	const source = context.req.query("source")?.trim();
	const requester = context.get("session")?.userId ?? "dashboard";
	const result: unknown = await client.musicManager.search({
		query,
		requester,
		...(source ? { source } : {}),
	});
	return context.json({ tracks: normalizeSearchTracks(result) });
});

music.get("/player/nodes", (context) => {
	const client = context.get("client");
	const manager = client.musicManager;
	if (!manager) {
		return context.json({ nodes: [] });
	}
	const nodeManager = manager.nodes as unknown as {
		nodes?: Map<string, MusicNode>;
		values?: () => Iterable<MusicNode>;
	};
	const rawNodes: MusicNode[] =
		nodeManager.nodes instanceof Map
			? [...nodeManager.nodes.values()]
			: typeof nodeManager.values === "function"
				? [...nodeManager.values()]
				: [];
	const nodes = rawNodes.map((node) => ({
		id: node.identifier,
		host: node.host,
		port: node.port,
		secure: node.secure,
		online: Boolean(node.connected),
		isNodeLink: Boolean(node.isNodeLink),
		version: node.version ?? null,
		state: (node as { state?: number }).state ?? null,
		capabilities: node.capabilities instanceof Set ? [...node.capabilities] : [],
		stats: node.stats
			? {
					players: node.stats.players,
					playingPlayers: node.stats.playingPlayers,
					uptime: node.stats.uptime,
					memory: node.stats.memory,
					cpu: node.stats.cpu,
				}
			: null,
		latency: Number.isFinite(node.latency) ? Math.round(node.latency) : null,
	}));
	return context.json({ nodes });
});

music.get("/player/history", async (context) => {
	const history = await listGuildHistory(guildIdOf(context));
	return context.json({ history });
});

music.get("/player/likes", async (context) => {
	const likes = await listLikedSongs(requireUserId(context));
	return context.json({ likes });
});

music.post("/player/likes/toggle", async (context) => {
	const body = await parseBody(context, libraryTrackSchema);
	const result = await toggleLikedSong(requireUserId(context), body);
	return context.json(result);
});

music.get("/player/playlists", async (context) => {
	const playlists = await listUserPlaylists(requireUserId(context));
	return context.json({ playlists });
});

music.post("/player/playlists", async (context) => {
	const body = await parseBody(context, playlistAddSchema);
	const playlist = await addTrackToPlaylist(requireUserId(context), body.name, body.track);
	return context.json({ playlist });
});

music.delete("/player/playlists/:name", async (context) => {
	const deleted = await deleteUserPlaylist(requireUserId(context), context.req.param("name"));
	return context.json({ deleted });
});

music.get("/player/lyrics", async (context) => {
	const guildId = guildIdOf(context);
	const queryTitle = context.req.query("title")?.trim() ?? "";
	const queryAuthor = context.req.query("author")?.trim() ?? "";
	const engine = context.get("client").musicEngine;
	const current = engine?.snapshot(guildId).current ?? null;
	if (queryTitle === "" && engine && typeof engine.loadNodeLyrics === "function") {
		const nodeLyrics = await engine.loadNodeLyrics(guildId).catch(() => null);
		if (nodeLyrics !== null && (nodeLyrics.synced || nodeLyrics.plain !== null)) {
			return context.json(nodeLyrics);
		}
	}
	const title = queryTitle !== "" ? queryTitle : (current?.title ?? "");
	const author = queryAuthor !== "" ? queryAuthor : (current?.author ?? "");
	if (!title) throw badRequest("Provide a song title or start playing a track.");
	const lyrics = await fetchTrackLyrics({
		title,
		author,
		...(current?.length ? { durationMs: current.length } : {}),
	});
	return context.json(lyrics);
});

music.post("/player/action", async (context) => {
	const engine = requireEngine(context.get("client"));
	const guild = guildOf(context);
	const body = await parseBody(context, playerActionSchema);
	const requesterId = context.get("session")?.userId ?? "dashboard";

	try {
		let snapshot: MusicPlayerSnapshot;
		switch (body.action) {
			case "play": {
				const voiceChannelId =
					body.voiceChannelId ?? context.get("member")?.voice.channelId ?? engine.snapshot(guild.id).voiceChannelId;
				if (!voiceChannelId) {
					throw badRequest("Join a voice channel or provide a voiceChannelId to start playback.");
				}
				const channel = guild.channels.cache.get(voiceChannelId);
				if (channel?.isVoiceBased() !== true) {
					throw badRequest("The selected channel is not a voice channel.");
				}
				snapshot = await engine.enqueue({
					guildId: guild.id,
					voiceChannelId,
					textChannelId: null,
					query: body.query,
					requesterId,
					...(body.source !== undefined ? { source: body.source } : {}),
					...(body.next !== undefined ? { next: body.next } : {}),
				});
				break;
			}
			case "pause":
				snapshot = await engine.pause(guild.id);
				break;
			case "resume":
				snapshot = await engine.resume(guild.id);
				break;
			case "skip":
				snapshot = await engine.skip(guild.id);
				break;
			case "previous":
				snapshot = await engine.previous(guild.id);
				break;
			case "stop":
				snapshot = await engine.stop(guild.id);
				break;
			case "shuffle":
				snapshot = await engine.shuffle(guild.id);
				break;
			case "clear":
				snapshot = await engine.clear(guild.id);
				break;
			case "loop":
				snapshot = await engine.loop(guild.id, body.mode);
				break;
			case "remove":
				snapshot = await engine.remove(guild.id, body.position);
				break;
			case "volume":
				snapshot = await engine.volume(guild.id, body.percent);
				break;
			case "seek":
				snapshot = await engine.seek(guild.id, body.position);
				break;
			case "replay":
				snapshot = await engine.replay(guild.id);
				break;
			case "jump":
				snapshot = await engine.jump(guild.id, body.position);
				break;
			case "move":
				snapshot = await engine.move(guild.id, body.from, body.to);
				break;
			case "autoplay":
				snapshot = await engine.autoplay(guild.id, body.enabled);
				break;
			case "filter":
				snapshot = await engine.filter(guild.id, body.preset);
				break;
			case "speed":
				snapshot = await engine.setSpeed(guild.id, body.rate);
				break;
			case "pitch":
				snapshot = await engine.setPitch(guild.id, body.rate);
				break;
		}
		return context.json({ snapshot });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.get("/player/chapters", async (context) => {
	const engine = requireEngine(context.get("client"));
	try {
		return context.json({ chapters: await engine.loadChapters(guildIdOf(context)) });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.get("/player/meaning", async (context) => {
	const engine = requireEngine(context.get("client"));
	const lang = context.req.query("lang")?.trim();
	try {
		return context.json({ meaning: await engine.loadMeaning(guildIdOf(context), lang === "" ? undefined : lang) });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.get("/player/mixes", async (context) => {
	const engine = requireEngine(context.get("client"));
	try {
		return context.json({ mixes: await engine.getMixes(guildIdOf(context)) });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.post("/player/mixes", async (context) => {
	const engine = requireEngine(context.get("client"));
	const body = await parseBody(
		context,
		z.object({ query: z.string().trim().min(1).max(300), volume: z.number().int().min(0).max(100).default(35) }),
	);
	try {
		const mix = await engine.addMix(guildIdOf(context), body.query, body.volume, requireUserId(context));
		return context.json({ mix });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.patch("/player/mixes/:mixId", async (context) => {
	const engine = requireEngine(context.get("client"));
	const body = await parseBody(context, z.object({ volume: z.number().int().min(0).max(100) }));
	try {
		await engine.updateMixVolume(guildIdOf(context), context.req.param("mixId"), body.volume);
		return context.json({ ok: true });
	} catch (error) {
		throw mapEngineError(error);
	}
});

music.delete("/player/mixes/:mixId", async (context) => {
	const engine = requireEngine(context.get("client"));
	try {
		await engine.removeMix(guildIdOf(context), context.req.param("mixId"));
		return context.json({ ok: true });
	} catch (error) {
		throw mapEngineError(error);
	}
});

function summaryOf(patch: Record<string, unknown>): string {
	if ("enabled" in patch) return patch.enabled === true ? "Turned the music system on" : "Turned the music system off";

	return "Changed which roles may use the music system";
}
