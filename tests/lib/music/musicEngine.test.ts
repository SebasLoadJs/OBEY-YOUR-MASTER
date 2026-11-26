import { EventEmitter } from "node:events";
import { type Manager, Track } from "nyxlink";
import { MusicEngine } from "@lib/music/musicEngine.util";

const GUILD = "900000000000000001";
const VOICE = "400000000000000001";
const TEXT = "400000000000000002";

function track(title: string, uri = `https://example.com/${title}`): Track {
	return new Track({
		encoded: `encoded-${title}`,
		info: {
			title,
			author: "Artist",
			length: 120_000,
			identifier: title,
			isSeekable: true,
			isStream: false,
			uri,
			artworkUrl: null,
			sourceName: "youtube",
			position: 0,
		},
		pluginInfo: {},
		userData: {},
	});
}

function fixture(
	search: () => Promise<{ tracks: Track[] }> = () => Promise.resolve({ tracks: [track("First")] }),
	options: { connectFails?: boolean; playFails?: boolean } = {},
) {
	const players = new Map<string, Record<string, unknown>>();
	const events = new EventEmitter();
	const manager = Object.assign(events, {
		search,
		players: {
			get: (guildId: string) => players.get(guildId),
			create: (config: { guildId: string; voiceChannelId: string; textChannelId: string }) => {
				const queue = {
					tracks: [] as Track[],
					add(rows: Track[]) {
						this.tracks.push(...rows);
					},
					insert(index: number, rows: Track[]) {
						this.tracks.splice(index, 0, ...rows);
					},
					remove(index: number) {
						return this.tracks.splice(index, 1)[0];
					},
					clear() {
						this.tracks = [];
					},
					shuffle() {
						this.tracks.reverse();
					},
					get size() {
						return this.tracks.length;
					},
					get all() {
						return this.tracks;
					},
				};
				const player = {
					...config,
					queue,
					current: null as Track | null,
					connected: false,
					playing: false,
					paused: false,
					autoPlay: false,
					volume: 100,
					loop: "off",
					lastPosition: 0,
					lastPositionTime: 0,
					setAutoPlay(value: boolean) {
						this.autoPlay = value;
					},
					setTextChannelId(value: string) {
						this.textChannelId = value;
					},
					connect() {
						if (options.connectFails === true) return Promise.reject(new Error("node_unavailable"));
						this.connected = true;
						return Promise.resolve();
					},
					play() {
						if (options.playFails === true) return Promise.resolve(false);
						this.current = queue.tracks.shift() ?? null;
						this.playing = this.current !== null;
						if (this.current !== null) events.emit("trackStart", this, this.current);
						return Promise.resolve(this.playing);
					},
					pause() {
						this.paused = true;
						events.emit("playerPause", this, true);
						return Promise.resolve();
					},
					resume() {
						this.paused = false;
						events.emit("playerPause", this, false);
						return Promise.resolve();
					},
					skip() {
						this.current = queue.tracks.shift() ?? null;
						if (this.current !== null) events.emit("trackStart", this, this.current);
						return Promise.resolve(true);
					},
					destroy() {
						players.delete(config.guildId);
						return Promise.resolve();
					},
				};
				players.set(config.guildId, player);
				return player;
			},
		},
	}) as unknown as Manager;
	return { manager, players };
}

it("starts one native queue and publishes its current track", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	const revisions: number[] = [];
	engine.subscribe((state) => revisions.push(state.revision));

	const state = await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	expect(players.size).toBe(1);
	expect(state).toMatchObject({ status: "playing", current: { title: "First" }, queue: [], queueTotal: 0 });
	expect(state.playbackId).toEqual(expect.any(String));
	expect(revisions.length).toBeGreaterThan(0);
});

it("reports an empty queue and audio failure instead of stale playing state", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});
	const player = players.get(GUILD);
	expect(player).toBeDefined();
	manager.emit("trackException", player as never, track("First"), new Error("unavailable"));
	expect(engine.snapshot(GUILD)).toMatchObject({ status: "error", active: false, error: "music_track_failed" });
	player!.current = null;
	manager.emit("queueEnd", player as never);
	expect(engine.snapshot(GUILD)).toMatchObject({ status: "idle", active: false, current: null, queueTotal: 0 });
});

it("isolates subscriber failures from playback and other subscribers", async () => {
	const { manager } = fixture();
	const engine = new MusicEngine(manager);
	let observed = 0;
	engine.subscribe(() => {
		throw new Error("dashboard disconnected");
	});
	engine.subscribe(() => observed++);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});
	expect(engine.snapshot(GUILD).status).toBe("playing");
	expect(observed).toBeGreaterThan(0);
});

it("cancels a search when Stop runs before the result arrives", async () => {
	let answer: ((value: { tracks: Track[] }) => void) | undefined;
	const { manager, players } = fixture(() => new Promise((resolve) => (answer = resolve)));
	const engine = new MusicEngine(manager);
	const pending = engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	await engine.stop(GUILD);
	answer?.({ tracks: [track("First")] });

	await expect(pending).rejects.toThrow("music_request_cancelled");
	expect(players.size).toBe(0);
	expect(engine.snapshot(GUILD)).toMatchObject({ status: "disconnected", current: null, queueTotal: 0 });
});

it("edits the native queue and keeps playback state consistent", async () => {
	const { manager } = fixture(() => Promise.resolve({ tracks: [track("First"), track("Second"), track("Third")] }));
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "Playlist",
		requesterId: "1",
	});

	expect(engine.snapshot(GUILD)).toMatchObject({ current: { title: "First" }, queueTotal: 2 });
	await engine.pause(GUILD);
	expect(engine.snapshot(GUILD).status).toBe("paused");
	await engine.resume(GUILD);
	expect(engine.snapshot(GUILD).status).toBe("playing");
	await expect(engine.remove(GUILD, 3)).rejects.toThrow("music_queue_invalid");
	await engine.remove(GUILD, 1);
	expect(engine.snapshot(GUILD).queue.map((row) => row.title)).toEqual(["Third"]);
	await engine.skip(GUILD);
	expect(engine.snapshot(GUILD)).toMatchObject({ current: { title: "Third" }, queueTotal: 0 });
});

it.each(["connectFails", "playFails"] as const)("does not leave a ghost queue when %s", async (failure) => {
	const { manager, players } = fixture(undefined, { [failure]: true });
	const engine = new MusicEngine(manager);

	await expect(
		engine.enqueue({ guildId: GUILD, voiceChannelId: VOICE, textChannelId: TEXT, query: "First", requesterId: "1" }),
	).rejects.toThrow();
	expect(players.size).toBe(0);
	expect(engine.snapshot(GUILD)).toMatchObject({ status: "error", current: null, queueTotal: 0 });
});

it("enqueues only the top match when loadType is search instead of flooding the queue", async () => {
	const { manager } = fixture(() =>
		Promise.resolve({ loadType: "search", tracks: [track("First"), track("Second"), track("Third")] }),
	);
	const engine = new MusicEngine(manager);

	const state = await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	expect(state).toMatchObject({ status: "playing", current: { title: "First" }, queue: [], queueTotal: 0 });
});

it("anchors live elapsed position on playerUpdate packets for lyrics synchronization", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});
	const player = players.get(GUILD);
	expect(player).toBeDefined();
	const current = player!.current as Track;
	delete (current as { duration?: number }).duration;
	current.position = 42_500;
	manager.emit("playerUpdate", player as never, current, {});

	expect(engine.snapshot(GUILD).current?.length).toBe(0);
	expect(engine.snapshot(GUILD).current?.elapsed).toBeGreaterThanOrEqual(42_500);
	expect(engine.snapshot(GUILD).current?.elapsed).toBeLessThan(43_500);
});

it("delegates autoplay to NyxLink instead of resolving its own next track", async () => {
	const ytUri = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
	const search = jest.fn().mockResolvedValueOnce({ loadType: "search", tracks: [track("First", ytUri)] });
	const { manager, players } = fixture(search);
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD);
	expect(player).toBeDefined();
	expect(await engine.autoplay(GUILD, true)).toMatchObject({ autoPlay: true });
	expect(player!.autoPlay).toBe(true);

	const ended = player!.current as Track;
	player!.current = null;
	manager.emit("queueEnd", player as never, ended);
	await new Promise((resolve) => setTimeout(resolve, 25));

	expect(search).toHaveBeenCalledTimes(1);
	expect(player!.autoPlay).toBe(true);
	expect(engine.snapshot(GUILD)).toMatchObject({ status: "idle", autoPlay: true });

	expect((await engine.autoplay(GUILD, false)).autoPlay).toBe(false);
	expect(player!.autoPlay).toBe(false);
});
it("stops cleanly when skip returns false on an empty queue, and throws when queued tracks fail to skip", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD) as {
		skip: () => Promise<boolean>;
		stop: () => Promise<void>;
		current: Track | null;
		queue: { add: (tracks: Track[]) => void };
	};
	player.skip = jest.fn().mockResolvedValue(false);
	player.stop = jest.fn().mockImplementation(() => {
		player.current = null;
		return Promise.resolve();
	});

	await expect(engine.skip(GUILD)).resolves.toMatchObject({ current: null });
	expect(player.stop).toHaveBeenCalledTimes(1);

	player.current = track("First");
	player.queue.add([track("Second")]);
	await expect(engine.skip(GUILD)).rejects.toThrow("music_skip_failed");
});

it("normalizes mix layer volume to 0..1 and unwraps NyxLink getMixes envelope", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD) as {
		addMix: jest.Mock;
		getMixes: jest.Mock;
		updateMixVolume: jest.Mock;
	};
	player.addMix = jest.fn().mockResolvedValue({ id: "mix-1", volume: 0.35 });
	player.getMixes = jest.fn().mockResolvedValue({ mixes: [{ id: "mix-1", volume: 0.35 }] });
	player.updateMixVolume = jest.fn().mockResolvedValue(player);

	await engine.addMix(GUILD, "Rain ambient", 35, "1");
	expect(player.addMix).toHaveBeenCalledWith(expect.any(Track), { volume: 0.35 });

	await expect(engine.getMixes(GUILD)).resolves.toEqual([{ id: "mix-1", volume: 0.35 }]);

	await engine.updateMixVolume(GUILD, "mix-1", 80);
	expect(player.updateMixVolume).toHaveBeenCalledWith("mix-1", 0.8);
});

it("parses NyxLink IChapter fields and delegates replay to player.replay()", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD) as {
		loadChapters: jest.Mock;
		replay: jest.Mock;
	};
	player.loadChapters = jest.fn().mockResolvedValue({
		data: [{ title: "Intro", startTime: 0, endTime: 15_000 }],
	});
	player.replay = jest.fn().mockResolvedValue(true);

	await expect(engine.loadChapters(GUILD)).resolves.toEqual([{ name: "Intro", startMs: 0, endMs: 15_000 }]);
	await engine.replay(GUILD);
	expect(player.replay).toHaveBeenCalledTimes(1);
});

it("applies SponsorBlock natively on NodeLink and Lavalink nodes", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD) as { node?: unknown };
	const updateSponsorBlock = jest.fn().mockResolvedValue({});
	const clearSponsorBlock = jest.fn().mockResolvedValue(undefined);
	player.node = { isNodeLink: true, rest: { updateSponsorBlock, clearSponsorBlock } };

	await engine.setSponsorBlock(GUILD, true);
	expect(updateSponsorBlock).toHaveBeenCalledWith(GUILD, expect.objectContaining({ enabled: true }));
	await engine.setSponsorBlock(GUILD, false);
	expect(clearSponsorBlock).toHaveBeenCalledWith(GUILD);

	const setCategories = jest.fn().mockResolvedValue(undefined);
	const clearCategories = jest.fn().mockResolvedValue(undefined);
	player.node = {
		isNodeLink: false,
		setLavalinkSponsorBlockCategories: setCategories,
		clearLavalinkSponsorBlockCategories: clearCategories,
	};

	await engine.setSponsorBlock(GUILD, true);
	expect(setCategories).toHaveBeenCalledWith(GUILD, expect.any(Array));
	await engine.setSponsorBlock(GUILD, false);
	expect(clearCategories).toHaveBeenCalledWith(GUILD);
});

it("parses both NodeLink ILyricsData and Lavalink LavaLyricsData in loadNodeLyrics", async () => {
	const { manager, players } = fixture();
	const engine = new MusicEngine(manager);
	await engine.enqueue({
		guildId: GUILD,
		voiceChannelId: VOICE,
		textChannelId: TEXT,
		query: "First",
		requesterId: "1",
	});

	const player = players.get(GUILD) as { node?: unknown };
	player.node = {
		isNodeLink: true,
		loadLyrics: jest.fn().mockResolvedValue({
			data: { synced: true, lines: [{ time: 2_000, text: "Hello world" }] },
		}),
	};
	await expect(engine.loadNodeLyrics(GUILD)).resolves.toEqual({
		synced: true,
		lines: [{ ms: 2_000, text: "Hello world" }],
		plain: null,
		source: "node",
	});

	player.node = {
		isNodeLink: false,
		getLavaLyrics: jest.fn().mockResolvedValue({
			text: "Plain line",
			lines: [{ timestamp: 4_500, line: "Synced line" }],
		}),
	};
	await expect(engine.loadNodeLyrics(GUILD)).resolves.toEqual({
		synced: true,
		lines: [{ ms: 4_500, text: "Synced line" }],
		plain: "Plain line",
		source: "node",
	});
});
