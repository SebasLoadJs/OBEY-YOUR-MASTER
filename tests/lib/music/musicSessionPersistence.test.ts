import { EventEmitter } from "node:events";
import { type Manager, Track } from "nyxlink";
import { type Logger } from "pino";
import { type TestifyClient } from "@core/client";
import { type MusicSessionRecord } from "@database/models/musicSession.schema";
import * as musicRepo from "@database/repositories/musicRepository";
import { MusicEngine } from "@lib/music/musicEngine.util";
import { flushMusicSessions, recoverMusicSessions } from "@lib/music/musicSessionPersistence.util";

jest.mock("@database/repositories/musicRepository", () => ({
	findMusicGuild: jest.fn(),
	findRecoverableMusicSessions: jest.fn(),
	saveMusicSession: jest.fn().mockResolvedValue(undefined),
	clearMusicSession: jest.fn().mockResolvedValue(undefined),
}));

const GUILD = "900000000000000001";
const VOICE = "400000000000000001";
const TEXT = "400000000000000002";

function makeTrack(title: string): Track {
	return new Track(
		{
			encoded: `encoded-${title}`,
			info: {
				title,
				author: "Artist",
				length: 120_000,
				identifier: title,
				isSeekable: true,
				isStream: false,
				uri: `https://example.com/${title}`,
				artworkUrl: null,
				sourceName: "youtube",
				position: 0,
			},
			pluginInfo: {},
			userData: {},
		},
		"user-1",
	);
}

function makeManager() {
	const players = new Map<string, Record<string, unknown>>();
	const events = new EventEmitter();
	return Object.assign(events, {
		players,
		search: jest.fn(),
	}) as unknown as Manager & { players: Map<string, Record<string, unknown>> };
}

interface MockPlayer {
	guildId: string;
	voiceChannelId: string;
	textChannelId?: string;
	queue: { tracks: Track[]; add: (rows: Track[]) => void; readonly size: number; readonly all: Track[] };
	current: Track | null;
	connected: boolean;
	playing: boolean;
	paused: boolean;
	destroyed: boolean;
	volume: number;
	loop: string;
	lastPosition: number;
	connect: jest.Mock<Promise<void>, []>;
	setVolumeAsync: jest.Mock<Promise<void>, [number]>;
	setLoop: jest.Mock<void, [string]>;
	play: jest.Mock<Promise<boolean>, []>;
	seek: jest.Mock<Promise<void>, [number]>;
	pause: jest.Mock<Promise<void>, []>;
	destroy: jest.Mock<Promise<void>, []>;
}

function attachPlayerFactory(
	manager: Manager & { players: Map<string, Record<string, unknown>> },
	options: { connectFails?: boolean } = {},
) {
	const events = manager as unknown as EventEmitter;
	(manager.players as unknown as Record<string, unknown>).create = (config: {
		guildId: string;
		voiceChannelId: string;
		textChannelId?: string;
	}) => {
		const queue = {
			tracks: [] as Track[],
			add(rows: Track[]) {
				this.tracks.push(...rows);
			},
			get size() {
				return this.tracks.length;
			},
			get all() {
				return this.tracks;
			},
		};
		const player: MockPlayer = {
			...config,
			queue,
			current: null,
			connected: false,
			playing: false,
			paused: false,
			destroyed: false,
			volume: 100,
			loop: "off",
			lastPosition: 0,
			connect: jest.fn(() => {
				if (options.connectFails) return Promise.reject(new Error("connect_failed"));
				player.connected = true;
				return Promise.resolve();
			}),
			setVolumeAsync: jest.fn((vol: number) => {
				player.volume = vol;
				return Promise.resolve();
			}),
			setLoop: jest.fn((mode: string) => {
				player.loop = mode;
			}),
			play: jest.fn(() => {
				player.current = queue.tracks.shift() ?? null;
				player.playing = player.current !== null;
				if (player.current !== null) events.emit("trackStart", player, player.current);
				return Promise.resolve(player.playing);
			}),
			seek: jest.fn((pos: number) => {
				player.lastPosition = pos;
				return Promise.resolve();
			}),
			pause: jest.fn(() => {
				player.paused = true;
				events.emit("playerPause", player, true);
				return Promise.resolve();
			}),
			destroy: jest.fn(() => {
				player.destroyed = true;
				manager.players.delete(config.guildId);
				return Promise.resolve();
			}),
		};
		manager.players.set(config.guildId, player as unknown as Record<string, unknown>);
		return player;
	};
}

const logger = {
	info: jest.fn(),
	warn: jest.fn(),
} as unknown as Logger;

describe("music session persistence and recovery", () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it("serializes active sessions and restores them with position, volume, loop, and pause state", async () => {
		const manager = makeManager();
		attachPlayerFactory(manager);
		const engine = new MusicEngine(manager);

		expect(engine.serializeSession(GUILD)).toBeNull();

		const first = makeTrack("First");
		const second = makeTrack("Second");
		const record: MusicSessionRecord = {
			guildId: GUILD,
			sessionId: "sess-1",
			revision: 4,
			voiceChannelId: VOICE,
			textChannelId: TEXT,
			currentTrack: { ...first.toJSON(), requester: "user-1" },
			queue: [{ ...second.toJSON(), requester: "user-1" }],
			history: [],
			position: 25_000,
			paused: true,
			volume: 80,
			loop: "queue",
			createdAt: new Date(),
			updatedAt: new Date(),
		};

		const snapshot = await engine.restore(record);
		expect(snapshot).not.toBeNull();
		expect(snapshot?.status).toBe("paused");
		expect(snapshot?.paused).toBe(true);
		expect(snapshot?.volume).toBe(80);
		expect(snapshot?.loop).toBe("queue");
		expect(snapshot?.current?.title).toBe("First");
		expect(snapshot?.queue).toHaveLength(1);
		expect(snapshot?.queue[0]?.title).toBe("Second");

		const serialized = engine.serializeSession(GUILD);
		expect(serialized?.position).toBe(25_000);
		expect(serialized?.paused).toBe(true);
		expect(serialized?.volume).toBe(80);

		await flushMusicSessions(engine, logger);
		expect(musicRepo.saveMusicSession).toHaveBeenCalledWith(GUILD, expect.objectContaining({ position: 25_000 }));
	});

	it("returns null gracefully when restore fails to connect", async () => {
		const manager = makeManager();
		attachPlayerFactory(manager, { connectFails: true });
		const engine = new MusicEngine(manager);

		const first = makeTrack("First");
		const result = await engine.restore({
			guildId: GUILD,
			revision: 1,
			voiceChannelId: VOICE,
			currentTrack: first.toJSON(),
			queue: [],
			history: [],
			position: 0,
			volume: 100,
			loop: "none",
			createdAt: new Date(),
			updatedAt: new Date(),
		});

		expect(result).toBeNull();
		expect(engine.snapshot(GUILD).status).toBe("disconnected");
	});

	it("recovers sessions with valid voice channels and clears stale ones", async () => {
		const manager = makeManager();
		attachPlayerFactory(manager);
		const engine = new MusicEngine(manager);

		const first = makeTrack("Recoverable");
		(musicRepo.findRecoverableMusicSessions as jest.Mock).mockResolvedValue([
			{
				guildId: GUILD,
				revision: 2,
				voiceChannelId: VOICE,
				currentTrack: first.toJSON(),
				queue: [],
				history: [],
				position: 0,
				volume: 100,
				loop: "none",
			},
			{
				guildId: "900000000000000099",
				revision: 1,
				voiceChannelId: "400000000000000099",
				currentTrack: first.toJSON(),
				queue: [],
				history: [],
				position: 0,
				volume: 100,
				loop: "none",
			},
		]);

		const client = {
			logger,
			guilds: {
				cache: new Map([
					[
						GUILD,
						{
							channels: {
								cache: new Map([[VOICE, { isVoiceBased: () => true }]]),
							},
						},
					],
				]),
			},
		} as unknown as TestifyClient;

		const count = await recoverMusicSessions(engine, client);
		expect(count).toBe(1);
		expect(musicRepo.clearMusicSession).toHaveBeenCalledWith("900000000000000099");
	});
});
