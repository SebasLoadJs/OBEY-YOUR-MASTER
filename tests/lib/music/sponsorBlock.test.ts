import { extractYouTubeVideoId, fetchSponsorSegments, findActiveSponsorSegment } from "@lib/music/sponsorBlock.util";

describe("sponsorBlock utilities", () => {
	const originalFetch = global.fetch;

	afterEach(() => {
		global.fetch = originalFetch;
		jest.restoreAllMocks();
	});

	it("extracts YouTube video IDs from watch, short, music, and bare identifier strings", () => {
		expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
		expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe("dQw4w9WgXcQ");
		expect(extractYouTubeVideoId("https://music.youtube.com/watch?v=abcDEF12345&list=PL1")).toBe("abcDEF12345");
		expect(extractYouTubeVideoId("https://soundcloud.com/artist/track", "dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
		expect(extractYouTubeVideoId("https://soundcloud.com/artist/track", "sc-123")).toBeNull();
	});

	it("fetches and sorts SponsorBlock segments and handles 404/network errors gracefully", async () => {
		jest.spyOn(global, "fetch").mockResolvedValue({
			ok: true,
			json: () =>
				Promise.resolve([
					{ category: "outro", segment: [180.5, 200.0] },
					{ category: "sponsor", segment: [15.0, 45.5] },
				]),
		} as unknown as Response);

		const segments = await fetchSponsorSegments("dQw4w9WgXcQ");
		expect(segments).toEqual([
			{ category: "sponsor", startMs: 15_000, endMs: 45_500 },
			{ category: "outro", startMs: 180_500, endMs: 200_000 },
		]);

		jest.spyOn(global, "fetch").mockResolvedValue({ ok: false, status: 404 } as unknown as Response);
		expect(await fetchSponsorSegments("dQw4w9WgXcQ")).toEqual([]);
	});

	it("detects when playback position falls inside a SponsorBlock segment", () => {
		const segments = [{ category: "sponsor", startMs: 10_000, endMs: 30_000 }];
		expect(findActiveSponsorSegment(segments, 9_500)).toBeNull();
		expect(findActiveSponsorSegment(segments, 10_000)).toEqual(segments[0]);
		expect(findActiveSponsorSegment(segments, 29_700)).toBeNull();
	});
});
