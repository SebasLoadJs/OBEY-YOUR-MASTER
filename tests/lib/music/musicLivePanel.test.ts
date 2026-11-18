import { parseCustomId } from "@core/button";
import { musicLivePanel } from "@lib/music/musicLivePanel.util";
import { type MusicPlayerSnapshot } from "@testify/shared";
import { idsOf, textOf } from "@tests/helpers/containers";

const userId = "100000000000000001";

function state(overrides: Partial<MusicPlayerSnapshot> = {}): MusicPlayerSnapshot {
	return {
		guildId: "900000000000000001",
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
			uri: null,
			artworkUrl: null,
			length: 120_000,
			elapsed: 30_000,
			sourceName: "youtube",
		},
		queue: [
			{
				title: "Next",
				author: "Artist",
				uri: null,
				artworkUrl: null,
				length: 100_000,
				elapsed: 0,
				sourceName: "youtube",
			},
		],
		queueTotal: 1,
		paused: false,
		volume: 80,
		loop: "none",
		...overrides,
	};
}

it("renders current track and queue directly from the native snapshot", () => {
	const panel = musicLivePanel(state(), userId);
	const shown = textOf(panel);
	expect(shown).toContain("Current");
	expect(shown).toContain("Next");
	expect(shown).toContain("0:30 / 2:00");
	for (const id of idsOf(panel).filter((id) => parseCustomId(id).id === "music")) {
		expect(parseCustomId(id).args.at(-1)).toBe(userId);
	}
});

it("shows actual connection and error states without a phantom track", () => {
	const connecting = textOf(musicLivePanel(state({ current: null, status: "connecting", active: false }), userId));
	expect(connecting).toContain("Connecting to voice");
	expect(connecting).not.toContain("Current");
	const failed = textOf(
		musicLivePanel(state({ current: null, status: "error", active: false, error: "music_track_failed" }), userId),
	);
	expect(failed).toContain("music_track_failed");
});

it("renders Spanish copy when language is es", () => {
	const panel = musicLivePanel(state(), userId, 0, undefined, "es");
	const raw = JSON.stringify(panel.components);
	expect(raw).toContain("Reproduciendo");
	expect(raw).toContain("Pausar");
	expect(raw).toContain("A continuación");
});
