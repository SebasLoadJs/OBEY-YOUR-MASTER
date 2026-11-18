import play from "@commands/music/play.command";

jest.mock("@database/repositories/botSettingsRepository", () => ({
	getBotSettings: jest.fn(() => Promise.resolve({ musicSources: "youtube" })),
}));

const { getBotSettings } = jest.requireMock("@database/repositories/botSettingsRepository");

function typing(typed: string, userId = "100000000000000001") {
	return {
		guildId: "200000000000000001",
		user: { id: userId },
		options: { getFocused: () => typed },
		respond: jest.fn((_choices: { name: string; value: string }[]) => Promise.resolve()),
	};
}

function track(title: string, uri = `https://youtu.be/${title}`) {
	return { title, author: "Artist", uri };
}

const search = jest.fn();
const client = { musicManager: { search } };

beforeEach(() => {
	jest.clearAllMocks();
	getBotSettings.mockResolvedValue({ musicSources: "youtube" });
	search.mockResolvedValue({ tracks: [track("one")] });
});

async function answer(typed: string) {
	const interaction = typing(typed);
	await play.autocomplete?.(interaction as never, client as never);
	expect(interaction.respond).toHaveBeenCalledTimes(1);
	return interaction.respond.mock.calls[0]?.[0] as { name: string; value: string }[];
}

it("searches NyxLink and returns a playable track", async () => {
	const choices = await answer("good song");
	expect(search).toHaveBeenCalledWith(expect.objectContaining({ query: "good song", source: "youtubemusic" }));
	expect(choices).toEqual([{ name: "one — Artist", value: "https://youtu.be/one" }]);
});

it("does not search for a link, short text, or a disabled source", async () => {
	expect(await answer("https://youtu.be/one")).toEqual([{ name: "Play this link", value: "https://youtu.be/one" }]);
	expect(await answer("ab")).toEqual([]);
	getBotSettings.mockResolvedValue({ musicSources: "soundcloud" });
	expect(await answer("https://youtu.be/one")).toEqual([]);
	expect(search).not.toHaveBeenCalled();
});

it("searches both allowed sources and keeps results that answered", async () => {
	getBotSettings.mockResolvedValue({ musicSources: "both" });
	search.mockImplementation(({ source }: { source: string }) =>
		source === "soundcloud"
			? Promise.resolve({ tracks: [track("sound", "https://soundcloud.com/artist/sound")] })
			: Promise.reject(new Error("node unavailable")),
	);
	const choices = await answer("mixed music");
	expect(search).toHaveBeenCalledTimes(2);
	expect(choices).toEqual([{ name: "SoundCloud · sound — Artist", value: "https://soundcloud.com/artist/sound" }]);
});

it("rejects rows Discord cannot accept and offers typed text on failure", async () => {
	search.mockResolvedValue({ tracks: [track("long", `https://example.com/${"x".repeat(110)}`)] });
	expect(await answer("another song")).toEqual([{ name: "Search: another song", value: "another song" }]);
	search.mockRejectedValue(new Error("offline"));
	expect(await answer("failing song")).toEqual([{ name: "Search: failing song", value: "failing song" }]);
});

it("ignores an older keystroke after the same user typed a newer one", async () => {
	let resolveFirst: ((value: unknown) => void) | undefined;
	search.mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)));
	search.mockResolvedValueOnce({ tracks: [track("new")] });
	const first = typing("older search");
	const second = typing("newer search");
	const pending = play.autocomplete?.(first as never, client as never);
	await play.autocomplete?.(second as never, client as never);
	resolveFirst?.({ tracks: [track("old")] });
	await pending;
	expect(first.respond).not.toHaveBeenCalled();
	expect(second.respond).toHaveBeenCalledTimes(1);
});
