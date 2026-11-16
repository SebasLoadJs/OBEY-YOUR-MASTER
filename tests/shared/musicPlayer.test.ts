import { applyMusicTick, newerMusicSnapshot, type MusicPlayerSnapshot, type MusicPlayerTick } from "@testify/shared";

const snapshot: MusicPlayerSnapshot = {
	guildId: "900000000000000001",
	sessionId: "session-a",
	revision: 4,
	status: "playing",
	active: true,
	updatedAt: 1_000,
	voiceChannelId: "400000000000000001",
	textChannelId: null,
	current: {
		title: "Song",
		author: "Artist",
		uri: "https://example.com/song",
		artworkUrl: null,
		length: 120_000,
		elapsed: 1_000,
		sourceName: "youtube",
	},
	queue: [],
	queueTotal: 0,
	paused: false,
	volume: 100,
	loop: "none",
	playbackId: "playback-a",
};

const tick: MusicPlayerTick = {
	guildId: snapshot.guildId,
	sessionId: snapshot.sessionId,
	revision: snapshot.revision,
	playbackId: "playback-a",
	updatedAt: 2_000,
	elapsed: 2_000,
	length: 120_000,
	status: "playing",
	paused: false,
	clockRunning: true,
	playbackRate: 1,
};

it("keeps a newer queue state when an older HTTP response arrives later", () => {
	expect(newerMusicSnapshot(snapshot, { ...snapshot, revision: 3, queueTotal: 0 })).toBe(snapshot);
	expect(newerMusicSnapshot(snapshot, { ...snapshot, revision: 5, queueTotal: 1 }).queueTotal).toBe(1);
	expect(newerMusicSnapshot(snapshot, { ...snapshot, updatedAt: 999 })).toBe(snapshot);
});

it("accepts a recovered session and ignores another guild", () => {
	expect(newerMusicSnapshot(snapshot, { ...snapshot, sessionId: "session-b", revision: 0 }).sessionId).toBe(
		"session-b",
	);
	expect(newerMusicSnapshot(snapshot, { ...snapshot, guildId: "another-guild", revision: 10 })).toBe(snapshot);
});

it("applies progress without altering the queue", () => {
	const result = applyMusicTick(snapshot, { ...tick, elapsed: 130_000 });

	expect(result.kind).toBe("applied");
	if (result.kind === "applied") {
		expect(result.snapshot.current?.elapsed).toBe(120_000);
		expect(result.snapshot.queue).toBe(snapshot.queue);
	}
});

it("requests a full state after a track, playback or queue revision changes", () => {
	expect(applyMusicTick(snapshot, { ...tick, playbackId: "playback-b" })).toEqual({ kind: "refresh" });
	expect(applyMusicTick(snapshot, { ...tick, revision: 5 })).toEqual({ kind: "refresh" });
	expect(applyMusicTick(snapshot, { ...tick, sessionId: "session-b" })).toEqual({ kind: "refresh" });
	expect(applyMusicTick(snapshot, { ...tick, elapsed: Number.NaN })).toEqual({ kind: "refresh" });
	const noPlaybackId = { ...tick };
	delete noPlaybackId.playbackId;
	expect(applyMusicTick(snapshot, noPlaybackId)).toEqual({ kind: "refresh" });
});
