import { type AutocompleteInteraction } from "discord.js";
import { type TestifyClient } from "@core/client";
import { nativeMusicAutocomplete } from "@lib/music/musicNativeSearch.util";

jest.mock("@lib/music/musicSources.util", () => ({
	readMusicSources: jest.fn().mockResolvedValue("youtube"),
	withinSources: jest.fn((parsed: unknown) => parsed),
}));

function makeInteraction(focused: string): {
	interaction: AutocompleteInteraction;
	respond: jest.Mock;
} {
	const respond = jest.fn().mockResolvedValue(undefined);
	const interaction = {
		guildId: "900000000000000001",
		user: { id: "100000000000000001" },
		options: { getFocused: () => focused },
		respond,
	} as unknown as AutocompleteInteraction;
	return { interaction, respond };
}

describe("nativeMusicAutocomplete", () => {
	it("returns only matching tracks without prepending a Search: <input> choice", async () => {
		const { interaction, respond } = makeInteraction("daft punk");
		const client = {
			musicManager: {
				search: jest.fn().mockResolvedValue({
					tracks: [{ title: "Around the World", author: "Daft Punk", uri: "https://youtube.com/watch?v=123" }],
				}),
			},
		} as unknown as TestifyClient;

		await nativeMusicAutocomplete(interaction, client);

		expect(respond).toHaveBeenCalledWith([
			{ name: "Around the World — Daft Punk", value: "https://youtube.com/watch?v=123" },
		]);
	});

	it("returns an empty list when musicManager is null instead of Search: <input>", async () => {
		const { interaction, respond } = makeInteraction("play");
		const client = { musicManager: null } as unknown as TestifyClient;

		await nativeMusicAutocomplete(interaction, client);

		expect(respond).toHaveBeenCalledWith([]);
	});

	it("returns an empty list when no tracks are found", async () => {
		const { interaction, respond } = makeInteraction("nonexistentxyz");
		const client = {
			musicManager: {
				search: jest.fn().mockResolvedValue({ tracks: [] }),
			},
		} as unknown as TestifyClient;

		await nativeMusicAutocomplete(interaction, client);

		expect(respond).toHaveBeenCalledWith([]);
	});
});
