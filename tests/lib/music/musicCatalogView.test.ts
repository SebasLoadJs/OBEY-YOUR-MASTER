import { Message } from "discord.js";
import { asMember, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { listGuildHistory, listLikedSongs } from "@database/repositories/musicLibraryRepository";
import { reply } from "@lib/discord/reply.util";
import {
	fetchCatalogAlbumDetail,
	fetchCatalogArtistProfile,
	fetchCatalogChart,
	searchMusicCatalog,
} from "@lib/music/musicCatalog.util";
import { enqueueCatalogTracks, showCatalogExplorer } from "@lib/music/musicCatalogView.util";
import { enqueueNative, requireMusicEngine, showNativePanel } from "@lib/music/musicNativeActions.util";

jest.mock("discord.js", () => {
	const actual = jest.requireActual<Record<string, unknown>>("discord.js");
	return { ...actual, Message: class Message {} };
});

jest.mock("@core/command", () => ({ asMember: jest.fn(), inGuild: jest.fn() }));
jest.mock("@core/language", () => ({ readerLanguage: jest.fn() }));
jest.mock("@database/repositories/musicLibraryRepository", () => ({
	listGuildHistory: jest.fn(),
	listLikedSongs: jest.fn(),
}));
jest.mock("@lib/discord/reply.util", () => ({ reply: jest.fn() }));
jest.mock("@lib/music/musicCatalog.util", () => ({
	fetchCatalogAlbumDetail: jest.fn(),
	fetchCatalogArtistProfile: jest.fn(),
	fetchCatalogChart: jest.fn(),
	playableCatalogQuery: jest.fn((track: { title: string; author: string }) => `${track.title} ${track.author}`),
	searchMusicCatalog: jest.fn(),
}));
jest.mock("@lib/music/musicNativeActions.util", () => ({
	describeEnqueuedNotice: jest.fn(() => "queued"),
	enqueueNative: jest.fn(),
	requireMusicEngine: jest.fn(),
	showNativePanel: jest.fn(),
}));

const track = (id: string) => ({
	kind: "track" as const,
	id,
	title: `Track ${id}`,
	author: "Artist",
	uri: `https://deezer.com/track/${id}`,
	artworkUrl: id === "1" ? "https://cdn.example.test/track.jpg" : null,
	length: id === "live" ? 0 : 180_000,
	sourceName: "deezer",
});

const album = (id: string) => ({
	kind: "album" as const,
	id,
	title: `Album ${id}`,
	author: "Artist",
	uri: `https://deezer.com/album/${id}`,
	artworkUrl: id === "1" ? "https://cdn.example.test/album.jpg" : null,
	...(id === "missing" ? {} : { totalTracks: 8, releaseDate: "2026-01-02" }),
	sourceName: "deezer",
});

const artist = (id: string) => ({
	kind: "artist" as const,
	id,
	title: `Artist ${id}`,
	uri: `https://deezer.com/artist/${id}`,
	artworkUrl: id === "1" ? "https://cdn.example.test/artist.jpg" : null,
	...(id === "missing" ? {} : { fans: 2500 }),
	sourceName: "deezer",
});

function interaction() {
	return {
		user: { id: "user-1", username: "Listener" },
		channel: { id: "text-1" },
		fetchReply: jest.fn(() => Promise.resolve({})),
	} as never;
}

type CollectorCallback = (...args: never[]) => void;

function connectedInteraction() {
	let collect: CollectorCallback | undefined;
	let end: CollectorCallback | undefined;
	const collector = {
		on: jest.fn((event: string, callback: CollectorCallback) => {
			if (event === "collect") collect = callback;
		}),
		once: jest.fn((event: string, callback: CollectorCallback) => {
			if (event === "end") end = callback;
		}),
		stop: jest.fn((reason: string) => {
			end?.(new Map() as never, reason as never);
		}),
	};
	const message = Object.assign(Object.create(Message.prototype) as Message, {
		edit: jest.fn(() => Promise.resolve()),
		createMessageComponentCollector: jest.fn(() => collector),
	});
	const input = {
		user: { id: "user-1", username: "Listener" },
		channel: { id: "text-1" },
		fetchReply: jest.fn(() => Promise.resolve(message)),
	} as never;
	return {
		collector,
		input,
		message,
		emit(item: Record<string, unknown>) {
			collect?.(item as never);
		},
	};
}

function catalogPrefix(): string {
	const call = jest.mocked(reply).mock.calls.at(-1);
	const match = /cat:[0-9a-f-]+:/.exec(JSON.stringify(call?.[1]));
	if (match === null) throw new Error("Catalog component prefix was not rendered.");
	return match[0];
}

function catalogComponent(customId: string, userId = "user-1") {
	return {
		customId,
		user: { id: userId },
		reply: jest.fn(() => Promise.resolve()),
		deferUpdate: jest.fn(() => Promise.resolve()),
		followUp: jest.fn(() => Promise.resolve()),
	};
}

async function flushCollector(): Promise<void> {
	await new Promise<void>((resolve) => {
		setImmediate(resolve);
	});
	await Promise.resolve();
}

describe("music catalog explorer", () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.mocked(readerLanguage).mockReturnValue("en");
		jest.mocked(inGuild).mockReturnValue({ id: "guild-1", name: "Guild" } as never);
		jest.mocked(reply).mockResolvedValue(undefined);
	});

	it("renders search tracks, albums, and artists including pagination and empty metadata", async () => {
		jest
			.mocked(searchMusicCatalog)
			.mockResolvedValueOnce({
				query: "tracks",
				tracks: [track("1"), track("2"), track("3"), track("4"), track("5"), track("live")],
				albums: [],
				artists: [],
			})
			.mockResolvedValueOnce({
				query: "albums",
				tracks: [],
				albums: [album("1"), album("missing")],
				artists: [],
			})
			.mockResolvedValueOnce({
				query: "artists",
				tracks: [],
				albums: [],
				artists: [artist("1"), artist("missing")],
			});

		await showCatalogExplorer(interaction(), {} as never, {
			kind: "search",
			query: "tracks",
		});
		await showCatalogExplorer(interaction(), {} as never, {
			kind: "search",
			query: "albums",
		});
		await showCatalogExplorer(interaction(), {} as never, {
			kind: "search",
			query: "artists",
		});

		expect(reply).toHaveBeenCalledTimes(3);
	});

	it("renders discovery, artist, and album frames in Spanish", async () => {
		jest.mocked(readerLanguage).mockReturnValue("es");
		jest.mocked(fetchCatalogChart).mockResolvedValue({
			query: "Top Charts",
			tracks: [],
			albums: [],
			artists: [artist("1"), artist("2"), artist("3"), artist("4"), artist("5"), artist("6")],
		});
		jest.mocked(fetchCatalogArtistProfile).mockResolvedValue({
			artist: artist("1"),
			topTracks: [track("1"), track("live")],
			albums: [album("1")],
		});
		jest.mocked(fetchCatalogAlbumDetail).mockResolvedValue({
			album: album("1"),
			tracks: [track("1"), track("2"), track("3"), track("4"), track("5"), track("6")],
		});

		await showCatalogExplorer(interaction(), {} as never, {
			kind: "discover",
			genreId: "132",
			initialTab: "artists",
		});
		await showCatalogExplorer(interaction(), {} as never, {
			kind: "artist",
			artistId: "1",
		});
		await showCatalogExplorer(interaction(), {} as never, {
			kind: "album",
			albumId: "1",
		});

		expect(fetchCatalogChart).toHaveBeenCalledWith("132");
		expect(reply).toHaveBeenCalledTimes(3);
	});

	it("renders liked songs and server history as local album collections", async () => {
		jest.mocked(listLikedSongs).mockResolvedValue([
			{
				trackId: "liked-1",
				title: "Liked",
				author: "Artist",
				uri: "https://example.test/liked",
				artworkUrl: null,
				length: 1,
				sourceName: "youtube",
			},
		] as never);
		jest.mocked(listGuildHistory).mockResolvedValue([
			{
				uri: "https://example.test/history",
				title: "History",
				author: "Artist",
				artworkUrl: null,
				length: 2,
				sourceName: "youtube",
			},
		] as never);

		await showCatalogExplorer(interaction(), {} as never, {
			kind: "likes",
			userId: "user-1",
		});
		await showCatalogExplorer(interaction(), {} as never, {
			kind: "history",
			guildId: "guild-1",
		});

		expect(listLikedSongs).toHaveBeenCalledWith("user-1", 50);
		expect(listGuildHistory).toHaveBeenCalledWith("guild-1", 25);
		expect(reply).toHaveBeenCalledTimes(2);
	});

	it("rejects missing artist and album records and survives an unavailable reply", async () => {
		jest.mocked(fetchCatalogArtistProfile).mockResolvedValue(null);
		await expect(
			showCatalogExplorer(interaction(), {} as never, {
				kind: "artist",
				artistId: "404",
			}),
		).rejects.toBeInstanceOf(UserFacingError);

		jest.mocked(fetchCatalogAlbumDetail).mockResolvedValue(null);
		await expect(
			showCatalogExplorer(interaction(), {} as never, {
				kind: "album",
				albumId: "404",
			}),
		).rejects.toBeInstanceOf(UserFacingError);

		jest.mocked(searchMusicCatalog).mockResolvedValue({
			query: "none",
			tracks: [],
			albums: [],
			artists: [],
		});
		const input = interaction() as unknown as { fetchReply: jest.Mock };
		input.fetchReply.mockRejectedValue(new Error("deleted"));
		await expect(
			showCatalogExplorer(input as never, {} as never, {
				kind: "search",
				query: "none",
			}),
		).resolves.toBeUndefined();
	});

	it("handles ownership, navigation, nested selections, batch play, and close controls", async () => {
		jest.mocked(asMember).mockReturnValue({ id: "member" } as never);
		jest.mocked(searchMusicCatalog).mockResolvedValue({
			query: "artists",
			tracks: [track("1")],
			albums: [album("1")],
			artists: [artist("1"), artist("2"), artist("3"), artist("4"), artist("5"), artist("6")],
		});
		jest.mocked(fetchCatalogArtistProfile).mockResolvedValue({
			artist: artist("1"),
			topTracks: [track("1"), track("2")],
			albums: [album("1")],
		});
		jest.mocked(fetchCatalogAlbumDetail).mockResolvedValue({
			album: album("1"),
			tracks: [track("1"), track("2"), track("3"), track("4"), track("5"), track("6")],
		});
		jest
			.mocked(enqueueNative)
			.mockResolvedValueOnce({ guildId: "guild-1", playbackId: "one" } as never)
			.mockResolvedValueOnce({ guildId: "guild-1", playbackId: "two" } as never);

		const harness = connectedInteraction();
		await showCatalogExplorer(harness.input, {} as never, {
			kind: "search",
			query: "artists",
			initialTab: "artists",
		});
		const prefix = catalogPrefix();

		const foreign = catalogComponent(`${prefix}page:1`, "someone-else");
		harness.emit(foreign);
		await flushCollector();
		expect(foreign.reply).toHaveBeenCalledWith(expect.objectContaining({ ephemeral: true }));

		const bundleAlbums = catalogComponent(`${prefix}tab:albums`);
		harness.emit(bundleAlbums);
		await flushCollector();

		const bundleAlbum = catalogComponent(`${prefix}pick:0`);
		harness.emit(bundleAlbum);
		await flushCollector();
		expect(fetchCatalogAlbumDetail).toHaveBeenCalledWith("1");

		const bundleBack = catalogComponent(`${prefix}back`);
		harness.emit(bundleBack);
		await flushCollector();

		const bundleArtists = catalogComponent(`${prefix}tab:artists`);
		harness.emit(bundleArtists);
		await flushCollector();

		const invalidPage = catalogComponent(`${prefix}page:not-a-page`);
		harness.emit(invalidPage);
		await flushCollector();

		const openArtist = catalogComponent(`${prefix}pick:0`);
		harness.emit(openArtist);
		await flushCollector();
		expect(fetchCatalogArtistProfile).toHaveBeenCalledWith("1");

		const albumsTab = catalogComponent(`${prefix}atab:albums`);
		harness.emit(albumsTab);
		await flushCollector();

		const openAlbum = catalogComponent(`${prefix}pick:0`);
		harness.emit(openAlbum);
		await flushCollector();
		expect(fetchCatalogAlbumDetail).toHaveBeenCalledWith("1");

		const nextPage = catalogComponent(`${prefix}page:1`);
		harness.emit(nextPage);
		await flushCollector();

		const back = catalogComponent(`${prefix}back`);
		harness.emit(back);
		await flushCollector();

		const playAll = catalogComponent(`${prefix}playall`);
		harness.emit(playAll);
		await flushCollector();
		expect(enqueueNative).toHaveBeenCalledTimes(2);
		expect(showNativePanel).toHaveBeenCalledTimes(1);
		expect(harness.collector.stop).toHaveBeenCalledWith("played");

		const closeHarness = connectedInteraction();
		await showCatalogExplorer(closeHarness.input, {} as never, {
			kind: "search",
			query: "artists",
			initialTab: "artists",
		});
		const closePrefix = catalogPrefix();
		closeHarness.emit(catalogComponent(`${closePrefix}close`));
		await flushCollector();
		expect(closeHarness.collector.stop).toHaveBeenCalledWith("closed");
		expect(closeHarness.message.edit).toHaveBeenCalledTimes(1);

		jest.mocked(searchMusicCatalog).mockResolvedValue({
			query: "track",
			tracks: [track("1")],
			albums: [],
			artists: [],
		});
		jest.mocked(requireMusicEngine).mockReturnValue({ snapshot: jest.fn(() => ({ playbackId: null })) } as never);
		jest.mocked(enqueueNative).mockResolvedValue({ guildId: "guild-1", playbackId: "track" } as never);
		const trackHarness = connectedInteraction();
		await showCatalogExplorer(trackHarness.input, {} as never, {
			kind: "search",
			query: "track",
			initialTab: "tracks",
		});
		const trackPrefix = catalogPrefix();
		trackHarness.emit(catalogComponent(`${trackPrefix}pick:0`));
		await flushCollector();
		expect(trackHarness.collector.stop).toHaveBeenCalledWith("played");
		expect(showNativePanel).toHaveBeenCalledTimes(2);
	});
});

describe("catalog batch enqueue", () => {
	beforeEach(() => jest.clearAllMocks());

	it("requires at least one track", async () => {
		await expect(
			enqueueCatalogTracks({} as never, {
				guildId: "guild",
				member: {} as never,
				textChannelId: null,
				requesterId: "user",
				tracks: [],
			}),
		).rejects.toBeInstanceOf(UserFacingError);
	});

	it("returns the latest resolved enqueue and skips an individual failed track", async () => {
		jest
			.mocked(enqueueNative)
			.mockResolvedValueOnce({ guildId: "guild", playbackId: "first" } as never)
			.mockRejectedValueOnce(new Error("unresolved"))
			.mockResolvedValueOnce({
				guildId: "guild",
				playbackId: "third",
			} as never);
		const result = await enqueueCatalogTracks({} as never, {
			guildId: "guild",
			member: {} as never,
			textChannelId: "text",
			requesterId: "user",
			tracks: [
				{ title: "One", author: "Artist" },
				{ title: "Two", author: "Artist" },
				{ title: "Three", author: "Artist" },
			],
			limit: 3,
		});

		expect(enqueueNative).toHaveBeenCalledTimes(3);
		expect(result).toEqual(expect.objectContaining({ playbackId: "third" }));
	});
});
