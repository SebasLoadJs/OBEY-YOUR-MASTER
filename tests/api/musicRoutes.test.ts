import { Collection } from "discord.js";
import { Hono } from "hono";
import { FeatureUnavailableError } from "nyxlink";
import { answerLikeTheApp, withSession } from "../helpers/apiHarness";
import { type ApiBindings } from "@api/context";
import { music } from "@api/routes/music";
import { type TestifyClient } from "@core/client";
import { type MusicPlayerSnapshot } from "@testify/shared";

jest.mock("@database/repositories/musicLibraryRepository", () => ({
	listGuildHistory: jest.fn(() => Promise.resolve([{ title: "Past Song", plays: 3 }])),
	listLikedSongs: jest.fn(() => Promise.resolve([{ trackId: "t-1", title: "Liked Song" }])),
	toggleLikedSong: jest.fn(() => Promise.resolve({ liked: true })),
	listUserPlaylists: jest.fn(() => Promise.resolve([{ name: "Chill", tracks: [] }])),
	addTrackToPlaylist: jest.fn(() => Promise.resolve({ name: "Chill", tracks: [{ url: "https://example.com/a" }] })),
	deleteUserPlaylist: jest.fn(() => Promise.resolve(true)),
}));

jest.mock("@lib/music/musicLyrics.util", () => ({
	fetchTrackLyrics: jest.fn(() =>
		Promise.resolve({ synced: true, lines: [{ ms: 1000, text: "Line 1" }], plain: "Line 1", source: "lrclib" }),
	),
}));

const GUILD = "900000000000000001";
const OWNER = "100000000000000001";
const VOICE = "400000000000000001";

function baseSnapshot(overrides: Partial<MusicPlayerSnapshot> = {}): MusicPlayerSnapshot {
	return {
		guildId: GUILD,
		sessionId: "sess-1",
		revision: 1,
		status: "playing",
		active: true,
		updatedAt: 1_700_000_000_000,
		voiceChannelId: VOICE,
		textChannelId: null,
		current: {
			title: "Song A",
			author: "Artist A",
			uri: "https://example.com/a",
			artworkUrl: null,
			length: 180_000,
			elapsed: 10_000,
			sourceName: "youtube",
		},
		queue: [],
		queueTotal: 0,
		paused: false,
		volume: 100,
		loop: "none",
		playbackId: "pb-1",
		...overrides,
	};
}

function makeApp(withEngine = true) {
	const guild = {
		id: GUILD,
		name: "Test Server",
		channels: {
			cache: new Collection<string, unknown>([[VOICE, { id: VOICE, isVoiceBased: () => true }]]),
		},
	};
	const engine = {
		snapshot: jest.fn(() => baseSnapshot()),
		enqueue: jest.fn(() => Promise.resolve(baseSnapshot({ revision: 2 }))),
		pause: jest.fn(() => Promise.resolve(baseSnapshot({ status: "paused", paused: true }))),
		resume: jest.fn(() => Promise.resolve(baseSnapshot({ status: "playing", paused: false }))),
		skip: jest.fn(() => Promise.resolve(baseSnapshot())),
		previous: jest.fn(() => Promise.resolve(baseSnapshot())),
		stop: jest.fn(() => Promise.resolve(baseSnapshot({ status: "disconnected", active: false, current: null }))),
		shuffle: jest.fn(() => Promise.resolve(baseSnapshot())),
		clear: jest.fn(() => Promise.resolve(baseSnapshot())),
		loop: jest.fn(() => Promise.resolve(baseSnapshot({ loop: "queue" }))),
		remove: jest.fn(() => Promise.resolve(baseSnapshot())),
		volume: jest.fn(() => Promise.resolve(baseSnapshot({ volume: 75 }))),
		seek: jest.fn(() => Promise.resolve(baseSnapshot())),
		loadNodeLyrics: jest.fn(() => Promise.resolve(null)),
		loadChapters: jest.fn(() => Promise.resolve([])),
		subscribe: jest.fn(() => () => undefined),
	};
	const musicManager = {
		nodes: {
			nodes: new Map([
				[
					"node-1",
					{
						identifier: "node-1",
						host: "127.0.0.1",
						port: 2333,
						secure: false,
						connected: true,
						isNodeLink: false,
						stats: { players: 1, playingPlayers: 1, uptime: 1000, memory: {}, cpu: {} },
						latency: 12,
					},
				],
			]),
		},
		search: jest.fn(() =>
			Promise.resolve({
				tracks: [
					{
						title: "Found Track",
						author: "Artist",
						uri: "https://example.com/found",
						artworkUrl: null,
						duration: 90_000,
						sourceName: "youtube",
					},
				],
			}),
		),
	};

	const client = {
		guilds: { cache: new Collection<string, unknown>([[GUILD, guild]]) },
		isOwner: (id: string) => id === OWNER,
		logger: { error: jest.fn() },
		musicEngine: withEngine ? engine : null,
		musicManager: withEngine ? musicManager : null,
	} as unknown as TestifyClient;

	const instance = new Hono<ApiBindings>();
	withSession(instance, client, { userId: OWNER, username: "owner" });
	instance.route("/guilds/:guildId/music", music);
	answerLikeTheApp(instance);

	return { instance, engine, musicManager };
}

describe("music player API routes", () => {
	it("returns 503 when audio nodes are not configured", async () => {
		const { instance } = makeApp(false);
		const res = await instance.request(`/guilds/${GUILD}/music/player`);
		expect(res.status).toBe(503);
		const body = (await res.json()) as { error: { code: string } };
		expect(body.error.code).toBe("music_unavailable");
	});

	it("returns the current player snapshot", async () => {
		const { instance } = makeApp(true);
		const res = await instance.request(`/guilds/${GUILD}/music/player`);
		expect(res.status).toBe(200);
		const body = (await res.json()) as MusicPlayerSnapshot;
		expect(body.current?.title).toBe("Song A");
		expect(body.status).toBe("playing");
	});

	it("searches tracks via NyxLink manager", async () => {
		const { instance, musicManager } = makeApp(true);
		const res = await instance.request(`/guilds/${GUILD}/music/player/search?q=lofi`);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { tracks: { title: string }[] };
		expect(body.tracks).toHaveLength(1);
		expect(body.tracks[0]?.title).toBe("Found Track");
		expect(musicManager.search).toHaveBeenCalledWith({ query: "lofi", requester: OWNER });
	});

	it("executes player actions and maps engine errors", async () => {
		const { instance, engine } = makeApp(true);

		const playRes = await instance.request(`/guilds/${GUILD}/music/player/action`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ action: "play", query: "test song", voiceChannelId: VOICE }),
		});
		expect(playRes.status).toBe(200);
		expect(engine.enqueue).toHaveBeenCalledWith(
			expect.objectContaining({ guildId: GUILD, voiceChannelId: VOICE, query: "test song", requesterId: OWNER }),
		);

		const volRes = await instance.request(`/guilds/${GUILD}/music/player/action`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ action: "volume", percent: 75 }),
		});
		expect(volRes.status).toBe(200);
		expect(engine.volume).toHaveBeenCalledWith(GUILD, 75);

		engine.skip.mockRejectedValueOnce(new Error("music_no_player"));
		const errRes = await instance.request(`/guilds/${GUILD}/music/player/action`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ action: "skip" }),
		});
		expect(errRes.status).toBe(409);
		const errBody = (await errRes.json()) as { error: { code: string } };
		expect(errBody.error.code).toBe("music_no_player");
	});

	it("refuses an unknown voice channel before asking NyxLink to connect", async () => {
		const { instance, engine } = makeApp(true);
		const res = await instance.request(`/guilds/${GUILD}/music/player/action`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ action: "play", query: "test song", voiceChannelId: "400000000000000099" }),
		});
		expect(res.status).toBe(400);
		expect(engine.enqueue).not.toHaveBeenCalled();
	});

	it("serves history, likes, playlists, and lyrics", async () => {
		const { instance } = makeApp(true);

		const historyRes = await instance.request(`/guilds/${GUILD}/music/player/history`);
		expect(historyRes.status).toBe(200);
		expect(((await historyRes.json()) as { history: unknown[] }).history).toHaveLength(1);

		const toggleRes = await instance.request(`/guilds/${GUILD}/music/player/likes/toggle`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ trackId: "t-1", title: "Liked Song" }),
		});
		expect(toggleRes.status).toBe(200);
		expect(await toggleRes.json()).toEqual({ liked: true });

		const playlistRes = await instance.request(`/guilds/${GUILD}/music/player/playlists`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ name: "Chill", track: { trackId: "t-1", title: "Song A" } }),
		});
		expect(playlistRes.status).toBe(200);

		const lyricsRes = await instance.request(`/guilds/${GUILD}/music/player/lyrics`);
		expect(lyricsRes.status).toBe(200);
		const lyricsBody = (await lyricsRes.json()) as { synced: boolean; source: string };
		expect(lyricsBody.synced).toBe(true);
		expect(lyricsBody.source).toBe("lrclib");

		const nodesRes = await instance.request(`/guilds/${GUILD}/music/player/nodes`);
		expect(nodesRes.status).toBe(200);
		const nodesBody = (await nodesRes.json()) as { nodes: { id: string; online: boolean }[] };
		expect(nodesBody.nodes).toHaveLength(1);
		expect(nodesBody.nodes[0]?.id).toBe("node-1");
		expect(nodesBody.nodes[0]?.online).toBe(true);
	});

	it("prefers node lyrics over LRCLIB when playing and maps FeatureUnavailableError to 409", async () => {
		const { instance, engine } = makeApp(true);
		engine.loadNodeLyrics.mockResolvedValueOnce({
			synced: true,
			lines: [{ ms: 500, text: "Node line" }],
			plain: "Node line",
			source: "node",
		} as never);

		const lyricsRes = await instance.request(`/guilds/${GUILD}/music/player/lyrics`);
		expect(lyricsRes.status).toBe(200);
		expect(await lyricsRes.json()).toEqual({
			synced: true,
			lines: [{ ms: 500, text: "Node line" }],
			plain: "Node line",
			source: "node",
		});

		engine.loadChapters.mockRejectedValueOnce(new FeatureUnavailableError("chapters", "lavalink"));
		const chaptersRes = await instance.request(`/guilds/${GUILD}/music/player/chapters`);
		expect(chaptersRes.status).toBe(409);
		expect((await chaptersRes.json()) as { error: { code: string } }).toMatchObject({
			error: { code: "feature_unavailable" },
		});
	});
});
