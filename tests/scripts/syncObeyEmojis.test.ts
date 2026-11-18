import { isExcludedOrPending, matchCatalogWithDiscord, normalizeEmojiName } from "../../scripts/syncObeyEmojis";

describe("syncObeyEmojis", () => {
	it("normalizes legacy obey names and sha256 suffixes", () => {
		expect(normalizeEmojiName("obey_play_70b55157")).toBe("play");
		expect(normalizeEmojiName("A-autoplay")).toBe("autoplay");
	});

	it("marks C15, M09, M10, and T proposals as excluded/pending", () => {
		expect(isExcludedOrPending({ id: "C15", label: "x", group: "C" })).toBe(true);
		expect(
			isExcludedOrPending({ id: "T001", label: "p", group: "T", visual_status: "proposal-pending-approval" }),
		).toBe(true);
		expect(isExcludedOrPending({ id: "A-play", label: "play", group: "A", visual_status: "approved-visual" })).toBe(
			false,
		);
	});

	it("matches Discord application emojis against the catalog and lists missing ones", () => {
		const report = matchCatalogWithDiscord(
			[
				{ id: "A-play", label: "play", group: "A", visual_status: "approved-visual" },
				{ id: "A-stop", label: "stop", group: "A", visual_status: "approved-visual", preferred: "stop.png" },
				{ id: "C15", label: "blocked", group: "C" },
			],
			[
				{ id: "111", name: "obey_play_70b55157", animated: false },
				{ id: "222", name: "obey_extra_12345678", animated: true },
			],
		);

		expect(report.matched).toEqual([
			{
				assetId: "A-play",
				label: "play",
				discordId: "111",
				discordName: "obey_play_70b55157",
				animated: false,
				confidence: "candidate",
			},
		]);
		expect(report.missingFromDiscord).toHaveLength(1);
		expect(report.missingFromDiscord[0]?.assetId).toBe("A-stop");
		expect(report.excludedOrPending).toEqual(["C15"]);
		expect(report.unmatchedDiscord).toHaveLength(1);
	});
});
