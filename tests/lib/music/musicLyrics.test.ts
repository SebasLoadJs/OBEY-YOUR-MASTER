import { fetchTrackLyrics, parseLrc } from "@lib/music/musicLyrics.util";

describe("music lyrics", () => {
	it("parses LRC timestamps into sorted millisecond lines", () => {
		const lines = parseLrc("[00:12.50] Second line\n[00:05.10] First line\n[invalid] skip\n[01:02.000] Third");
		expect(lines).toEqual([
			{ ms: 5_100, text: "First line" },
			{ ms: 12_500, text: "Second line" },
			{ ms: 62_000, text: "Third" },
		]);
	});

	it("returns synced lyrics from LRCLIB when available", async () => {
		const originalFetch = global.fetch;
		global.fetch = jest.fn().mockResolvedValue({
			ok: true,
			json: () => Promise.resolve({ syncedLyrics: "[00:01.00] Hello world", plainLyrics: "Hello world" }),
		}) as typeof fetch;

		try {
			const res = await fetchTrackLyrics({ title: "Song", author: "Artist", durationMs: 120_000 });
			expect(res.synced).toBe(true);
			expect(res.source).toBe("lrclib");
			expect(res.lines).toEqual([{ ms: 1_000, text: "Hello world" }]);
		} finally {
			global.fetch = originalFetch;
		}
	});
});
