import { type VoiceState } from "discord.js";
import { type TestifyClient } from "@core/client";
import {
	attachMusicVoiceLeaveTracker,
	handleMusicVoiceState,
	MUSIC_EMPTY_LEAVE_MS,
	resetMusicVoiceLeaveTimers,
} from "@lib/music/musicVoiceLeave.util";

function makeVoiceChannel(id: string, members: { id: string; bot: boolean }[]) {
	const map = new Map(members.map((m) => [m.id, { id: m.id, user: { bot: m.bot } }]));
	return {
		id,
		isVoiceBased: () => true,
		members: map,
	};
}

function makeClient(options: {
	requesterId?: string;
	elapsed?: number;
	playbackId?: string;
	voiceChannelId?: string | null;
	members?: { id: string; bot: boolean }[];
}) {
	const listeners = new Set<(snap: unknown) => void>();
	const stop = jest.fn().mockResolvedValue(undefined);
	const channelId = options.voiceChannelId === undefined ? "vc-1" : options.voiceChannelId;
	const channel = channelId ? makeVoiceChannel(channelId, options.members ?? []) : undefined;

	const snapshot = {
		guildId: "g-1",
		active: channelId !== null,
		status: channelId !== null ? ("playing" as const) : ("disconnected" as const),
		voiceChannelId: channelId,
		textChannelId: "tc-1",
		playbackId: options.playbackId ?? "pb-1",
		current:
			options.requesterId !== undefined
				? {
						title: "Song",
						author: "Artist",
						requester: options.requesterId,
						elapsed: options.elapsed ?? 10_000,
					}
				: null,
	};

	const client = {
		user: { id: "bot-1" },
		musicEngine: {
			snapshot: () => snapshot,
			stop,
			subscribe: (fn: (snap: unknown) => void) => {
				listeners.add(fn);
				return () => listeners.delete(fn);
			},
		},
	} as unknown as TestifyClient;

	return { client, stop, channel, snapshot, listeners };
}

function makeState(memberId: string, channelId: string | null, channel: unknown, bot = false): VoiceState {
	return {
		id: memberId,
		channelId,
		channel,
		member: { user: { bot } },
		guild: {
			id: "g-1",
			channels: {
				cache: new Map(channel && channelId ? [[channelId, channel]] : []),
			},
		},
	} as unknown as VoiceState;
}

describe("musicVoiceLeave", () => {
	beforeEach(() => {
		jest.useFakeTimers();
		resetMusicVoiceLeaveTimers();
	});

	afterEach(() => {
		resetMusicVoiceLeaveTimers();
		jest.useRealTimers();
	});

	it("keeps playing when requester leaves if other non-bot listeners remain", async () => {
		const { client, stop, channel } = makeClient({
			requesterId: "user-1",
			elapsed: 5_000,
			members: [
				{ id: "bot-1", bot: true },
				{ id: "user-2", bot: false },
			],
		});

		await handleMusicVoiceState(
			client,
			makeState("user-1", "vc-1", channel),
			makeState("user-1", null, null),
			Date.now(),
		);

		jest.advanceTimersByTime(MUSIC_EMPTY_LEAVE_MS + 1_000);
		expect(stop).not.toHaveBeenCalled();
	});

	it("leaves immediately when requester leaves within 50s and nobody else is listening", async () => {
		const { client, stop, channel } = makeClient({
			requesterId: "user-1",
			elapsed: 20_000,
			members: [{ id: "bot-1", bot: true }],
		});
		const stopTracker = attachMusicVoiceLeaveTracker(client);

		await handleMusicVoiceState(
			client,
			makeState("user-1", "vc-1", channel),
			makeState("user-1", null, null),
			Date.now(),
		);

		expect(stop).toHaveBeenCalledWith("g-1");
		stopTracker();
	});

	it("waits 5 minutes before leaving when channel becomes empty after >= 50s, and cancels if someone joins", async () => {
		const { client, stop, channel } = makeClient({
			requesterId: "user-1",
			elapsed: 65_000,
			members: [{ id: "bot-1", bot: true }],
		});

		await handleMusicVoiceState(
			client,
			makeState("user-1", "vc-1", channel),
			makeState("user-1", null, null),
			Date.now(),
		);

		jest.advanceTimersByTime(MUSIC_EMPTY_LEAVE_MS - 1_000);
		expect(stop).not.toHaveBeenCalled();

		// Someone joins before 5 minutes expire: cancels timer.
		await handleMusicVoiceState(
			client,
			makeState("user-2", null, null),
			makeState("user-2", "vc-1", channel),
			Date.now(),
		);

		jest.advanceTimersByTime(5_000);
		expect(stop).not.toHaveBeenCalled();

		// Everyone leaves again and 5 minutes elapse: stops and leaves.
		await handleMusicVoiceState(
			client,
			makeState("user-2", "vc-1", channel),
			makeState("user-2", null, null),
			Date.now(),
		);

		jest.advanceTimersByTime(MUSIC_EMPTY_LEAVE_MS);
		expect(stop).toHaveBeenCalledWith("g-1");
	});
});
