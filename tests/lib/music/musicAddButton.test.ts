import musicAdd from "@buttons/musicAdd";
import type * as Checks from "@core/checks";
import type * as MusicLib from "@lib/music";

jest.mock("@core/checks", () => ({
	...jest.requireActual<typeof Checks>("@core/checks"),
	checkMusicControl: jest.fn(() => Promise.resolve(null)),
}));
jest.mock("@lib/music", () => ({
	...jest.requireActual<typeof MusicLib>("@lib/music"),
	enqueueNative: jest.fn(() =>
		Promise.resolve({
			guildId: "guild-1",
			sessionId: "sess-1",
			revision: 1,
			status: "playing",
			active: true,
			updatedAt: Date.now(),
			voiceChannelId: "voice-1",
			textChannelId: "text-1",
			current: {
				title: "Track A",
				author: "Artist",
				uri: "https://open.spotify.com/track/abc",
				artworkUrl: null,
				length: 120_000,
				elapsed: 0,
				sourceName: "spotify",
			},
			queue: [],
			queueTotal: 0,
			paused: false,
			volume: 100,
			loop: "none",
		}),
	),
}));
const { checkMusicControl } = jest.requireMock("@core/checks");
const { enqueueNative } = jest.requireMock("@lib/music");

const USER = "100000000000000002";

function member(channelId: string | null): object {
	return { voice: { channel: channelId === null ? null : { id: channelId }, channelId } };
}

function pressed(inVoice: string | null = "voice-1") {
	return {
		user: { id: USER },
		guild: { id: "guild-1" },
		member: member(inVoice),
		isButton: () => true,
		isModalSubmit: () => false,
		showModal: jest.fn(() => Promise.resolve()),
	};
}

function submitted(query: string) {
	return {
		user: { id: USER },
		guild: { id: "guild-1" },
		channelId: "text-1",
		member: member("voice-1"),
		isButton: () => false,
		isModalSubmit: () => true,
		fields: { getTextInputValue: () => query },
		deferReply: jest.fn(() => Promise.resolve()),
		editReply: jest.fn(() => Promise.resolve()),
	};
}

const context = (action: string) => ({
	client: { musicEngine: { snapshot: () => ({ voiceChannelId: null, status: "disconnected" }) } } as never,
	action,
	args: [],
});

beforeEach(() => {
	jest.clearAllMocks();
	checkMusicControl.mockResolvedValue(null);
});

describe("the Add to queue button", () => {
	/** It carries no owner, so the music system's switch and DJ roles are the only thing standing in the way. */
	it("refuses somebody the music system would refuse, before any form appears", async () => {
		checkMusicControl.mockResolvedValue("You need a DJ role to use the music commands here.");
		const interaction = pressed();

		await expect(musicAdd.run(interaction as never, context("open"))).rejects.toThrow(/DJ role/);
		expect(interaction.showModal).not.toHaveBeenCalled();
	});
});

describe("submitting the form", () => {
	/** A form can sit open while somebody changes the roles, so the submit is checked again. */
	it("checks access again on the submit", async () => {
		checkMusicControl.mockResolvedValue("The music system is switched off in this server.");
		const interaction = submitted("some song");

		await expect(musicAdd.run(interaction as never, context("submit"))).rejects.toThrow(/switched off/);
	});

	it("rejects an empty query before deferring", async () => {
		const interaction = submitted("   ");

		await expect(musicAdd.run(interaction as never, context("submit"))).rejects.toThrow(/what to play/i);
		expect(interaction.deferReply).not.toHaveBeenCalled();
	});

	it("accepts a Spotify link and passes it to NyxLink enqueueNative", async () => {
		const interaction = submitted("https://open.spotify.com/track/abc");

		await musicAdd.run(interaction as never, context("submit"));
		expect(interaction.deferReply).toHaveBeenCalledTimes(1);
		expect(enqueueNative).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ guildId: "guild-1", rawQuery: "https://open.spotify.com/track/abc" }),
		);
		expect(interaction.editReply).toHaveBeenCalledTimes(1);
	});
});
