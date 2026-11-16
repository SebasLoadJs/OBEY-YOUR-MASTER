import { musicSnapshot } from "@lib/music/musicSnapshot.util";

const current = {
	title: "Song",
	author: "Artist",
	uri: "https://example.com/song",
	artworkUrl: null,
	length: 120_000,
	elapsed: 2_000,
	sourceName: "youtube",
};

const raw = {
	guildId: "900000000000000001",
	sessionId: "bc8cb27b-c96b-4e7a-b1ea-86f90b9ac717",
	revision: 12,
	status: "playing",
	active: true,
	updatedAt: 2_000,
	voiceChannelId: "400000000000000001",
	textChannelId: null,
	current,
	queue: [current, { ...current, title: "Next song", elapsed: 0 }],
	queueTotal: 1,
	paused: false,
	volume: 100,
	loop: "none",
	playbackId: "d7653a22-69d1-413e-8c33-310f4a0e9272",
	playbackRate: 1,
	clockRunning: true,
};

it("separates the current track from the upcoming queue", () => {
	const adapted = musicSnapshot(raw);

	expect(adapted.current?.title).toBe("Song");
	expect(adapted.queue.map((track) => track.title)).toEqual(["Next song"]);
	expect(adapted.queueTotal).toBe(1);
	expect(adapted.playbackId).toBe(raw.playbackId);
});

it("keeps an idle queue visible when there is no current track", () => {
	const adapted = musicSnapshot({ ...raw, active: false, status: "idle", current: undefined, queue: [raw.queue[1]] });

	expect(adapted.current).toBeNull();
	expect(adapted.queue).toHaveLength(1);
});

it("rejects a malformed engine state instead of showing stale playback", () => {
	expect(() => musicSnapshot({ ...raw, revision: -1 })).toThrow();
	expect(() => musicSnapshot({ ...raw, status: "mystery" })).toThrow();
});
