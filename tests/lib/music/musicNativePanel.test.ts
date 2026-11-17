import { nativeMusicPanel, nativePanelState } from "@lib/music/musicNativePanel.util";
import { type MusicPlayerSnapshot } from "@testify/shared";
import { textOf } from "@tests/helpers/containers";

const guildId = "900000000000000001";
const userId = "100000000000000001";

function snapshot(overrides: Partial<MusicPlayerSnapshot> = {}): MusicPlayerSnapshot {
	return {
		guildId,
		sessionId: "eaf2d834-3c36-4b9d-8575-87a58e0e31ea",
		revision: 3,
		status: "playing",
		active: true,
		updatedAt: 1,
		voiceChannelId: "400000000000000001",
		textChannelId: "400000000000000002",
		current: {
			title: "Current",
			author: "Artist",
			uri: "https://youtube.com/watch?v=current",
			artworkUrl: null,
			length: 120_000,
			elapsed: 30_000,
			sourceName: "youtube",
			requester: userId,
		},
		queue: [
			{
				title: "Next",
				author: "Artist",
				uri: "https://youtube.com/watch?v=next",
				artworkUrl: null,
				length: 100_000,
				elapsed: 0,
				sourceName: "youtubemusic",
			},
		],
		queueTotal: 1,
		paused: false,
		volume: 80,
		loop: "none",
		...overrides,
	};
}

it("draws the NyxLink current track and upcoming queue from one snapshot", () => {
	const state = nativePanelState(snapshot(), userId);
	expect(state.queue).toMatchObject({ index: 0, loop: "off" });
	expect(state.queue.tracks.map((track) => track.title)).toEqual(["Current", "Next"]);
	expect(state.playedMs).toBe(30_000);
	expect(textOf(nativeMusicPanel(snapshot(), userId))).toContain("Next");
});

it("shows connection and failure states without inventing a playing track", () => {
	const connecting = nativePanelState(
		snapshot({ current: null, queue: [], queueTotal: 0, status: "connecting" }),
		userId,
	);
	expect(connecting.queue.index).toBe(-1);
	expect(connecting.note).toContain("connecting");
	const failed = nativePanelState(
		snapshot({ current: null, queue: [], queueTotal: 0, status: "error", error: "music_track_failed" }),
		userId,
	);
	expect(failed.note).toContain("music_track_failed");
});
