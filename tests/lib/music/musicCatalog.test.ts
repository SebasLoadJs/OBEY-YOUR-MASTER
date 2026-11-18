import { extractCatalogId, playableCatalogQuery, searchMusicCatalog } from "@lib/music/musicCatalog.util";

describe("musicCatalog utilities", () => {
	const originalFetch = global.fetch;

	afterEach(() => {
		global.fetch = originalFetch;
		jest.restoreAllMocks();
	});

	it("extracts numeric IDs from bare IDs, prefixed values, and Deezer URLs", () => {
		expect(extractCatalogId("12345", "artist")).toBe("12345");
		expect(extractCatalogId("artist:67890", "artist")).toBe("67890");
		expect(extractCatalogId("https://www.deezer.com/es/artist/24680", "artist")).toBe("24680");
		expect(extractCatalogId("album:54321", "album")).toBe("54321");
		expect(extractCatalogId("https://deezer.com/album/999", "album")).toBe("999");
		expect(extractCatalogId("https://deezer.com/track/999", "album")).toBeNull();
	});

	it("prefers direct playable URLs when YouTube/SoundCloud and falls back to title + author search", () => {
		expect(
			playableCatalogQuery({
				title: "Track",
				author: "Artist",
				uri: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
			}),
		).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
		expect(
			playableCatalogQuery({
				title: "Starboy",
				author: "The Weeknd",
				uri: "https://www.deezer.com/track/13791930",
			}),
		).toBe("Starboy The Weeknd");
	});

	it("combines Deezer metadata and falls back to NyxLink tracks when Deezer is unavailable", async () => {
		global.fetch = jest.fn(() => Promise.reject(new Error("network down"))) as typeof fetch;
		const nyxSearch = jest.fn(() =>
			Promise.resolve({
				tracks: [{ title: "Fallback Track", author: "Artist", uri: "https://youtu.be/abc", length: 180_000 }],
			}),
		);
		const client = { musicManager: { search: nyxSearch } } as never;

		const bundle = await searchMusicCatalog(client, "fallback query");
		expect(nyxSearch).toHaveBeenCalledWith(
			expect.objectContaining({ query: "fallback query", source: "youtubemusic" }),
		);
		expect(bundle.tracks).toHaveLength(1);
		expect(bundle.tracks[0]?.title).toBe("Fallback Track");
	});
});
