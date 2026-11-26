import { EventEmitter } from "node:events";
import { type Guild } from "discord.js";
import { type Manager } from "nyxlink";
import { type TestifyClient } from "@core/client";
import { MusicSessionModel } from "@database/models/musicSession.schema";
import { clearMusicSession } from "@database/repositories/musicRepository";
import guildDeleteEvent from "@events/create/guildDelete.event";
import { MusicEngine } from "@lib/music/musicEngine.util";

describe("audit regression fixes", () => {
	it("does not destroy an already-active player when enqueue fails", async () => {
		const emitter = new EventEmitter();
		const fakeManager = emitter as unknown as Manager & {
			players: Map<string, unknown>;
			search: jest.Mock;
		};
		const existingPlayer = {
			guildId: "g-1",
			voiceChannelId: "vc-1",
			textChannelId: "tc-1",
			connected: true,
			paused: false,
			destroyed: false,
			volume: 100,
			loop: "off",
			lastPosition: 12_000,
			current: {
				identifier: "t-1",
				title: "Playing Song",
				author: "Artist",
				duration: 180_000,
				uri: "https://example.com/1",
				isStream: false,
				requester: "u-1",
				encoded: "enc-1",
			},
			queue: {
				all: [],
				add: jest.fn(() => {
					throw new Error("queue_add_failed");
				}),
				insert: jest.fn(),
			},
			setTextChannelId: jest.fn(),
			destroy: jest.fn(),
		};
		Object.assign(fakeManager, {
			players: new Map([["g-1", existingPlayer]]),
			search: jest.fn().mockResolvedValue({
				loadType: "search",
				tracks: [
					{
						encoded: "enc-2",
						info: {
							identifier: "t-2",
							title: "Second Song",
							author: "Artist 2",
							length: 120_000,
							uri: "https://example.com/2",
							isStream: false,
							sourceName: "youtube",
						},
					},
				],
			}),
		});

		const engine = new MusicEngine(fakeManager);
		await expect(
			engine.enqueue({
				guildId: "g-1",
				voiceChannelId: "vc-1",
				textChannelId: "tc-1",
				query: "second song",
				requesterId: "u-2",
				next: false,
			}),
		).rejects.toThrow("queue_add_failed");

		expect(existingPlayer.destroy).not.toHaveBeenCalled();
	});

	it("clears voiceChannelId and textChannelId on playerDestroyed", () => {
		const emitter = new EventEmitter();
		const players = new Map<string, unknown>();
		const fakeManager = emitter as unknown as Manager;
		const player = {
			guildId: "g-1",
			voiceChannelId: "vc-9",
			textChannelId: "tc-9",
			destroyed: false,
			paused: false,
			volume: 100,
			loop: "off",
			lastPosition: 0,
			queue: { all: [] },
			current: { title: "A", author: "B", uri: null, requester: "u-1" },
		};
		players.set("g-1", player);
		Object.assign(fakeManager, { players });
		const engine = new MusicEngine(fakeManager);

		emitter.emit("trackStart", player);
		expect(engine.snapshot("g-1").voiceChannelId).toBe("vc-9");

		players.delete("g-1");
		emitter.emit("playerDestroyed", player);
		const after = engine.snapshot("g-1");
		expect(after.status).toBe("disconnected");
		expect(after.voiceChannelId).toBeNull();
		expect(after.textChannelId).toBeNull();
	});

	it("clearMusicSession uses $unset for voiceChannelId and textChannelId", async () => {
		const exec = jest.fn().mockResolvedValue({});
		const spy = jest.spyOn(MusicSessionModel, "updateOne").mockReturnValue({ exec } as never);
		await clearMusicSession("g-1");
		expect(spy).toHaveBeenCalledWith(
			{ guildId: "g-1" },
			{
				$set: {
					currentTrack: null,
					queue: [],
					paused: false,
					position: 0,
				},
				$unset: {
					voiceChannelId: 1,
					textChannelId: 1,
				},
			},
		);
		spy.mockRestore();
	});

	it("guildDelete ignores unavailable guilds during Discord outages", async () => {
		const client = {} as TestifyClient;
		const unavailableGuild = { id: "g-outage", available: false } as unknown as Guild;
		await expect(guildDeleteEvent.run(client, unavailableGuild)).resolves.toBeUndefined();
	});
});
