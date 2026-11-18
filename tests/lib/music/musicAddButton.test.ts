import musicAdd from "@buttons/musicAdd";
import type * as Checks from "@core/checks";

jest.mock("@core/checks", () => ({
	...jest.requireActual<typeof Checks>("@core/checks"),
	checkMusicControl: jest.fn(() => Promise.resolve(null)),
}));
const { checkMusicControl } = jest.requireMock("@core/checks");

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

	it("refuses a Spotify link by name rather than playing nothing", async () => {
		const interaction = submitted("https://open.spotify.com/track/abc");

		await expect(musicAdd.run(interaction as never, context("submit"))).rejects.toThrow(/Spotify/);
		expect(interaction.deferReply).not.toHaveBeenCalled();
	});
});
