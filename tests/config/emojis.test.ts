import { emojiComponent, emojiText, formatEmojiEntry, OBEY_EMOJIS, resolveComponentEmoji } from "@config/emojis";

describe("OBEY emoji registry", () => {
	it("falls back to Unicode for every registered key when id is unset", () => {
		for (const key of Object.keys(OBEY_EMOJIS) as (keyof typeof OBEY_EMOJIS)[]) {
			const text = emojiText(key);
			const component = emojiComponent(key);
			expect(text.length).toBeGreaterThan(0);
			expect(text).not.toContain("<:");
			expect(component).toBe(OBEY_EMOJIS[key].fallback);
		}
	});

	it("formats custom static and animated emojis for text and components", () => {
		expect(formatEmojiEntry({ id: "123456", name: "obey_play", fallback: "▶️" })).toBe("<:obey_play:123456>");
		expect(formatEmojiEntry({ id: "123456", name: "obey_wave", animated: true, fallback: "🎶" })).toBe(
			"<a:obey_wave:123456>",
		);
		expect(resolveComponentEmoji({ id: "123456", name: "obey_play", fallback: "▶️" })).toEqual({
			id: "123456",
			name: "obey_play",
		});
		expect(resolveComponentEmoji({ id: "123456", name: "obey_wave", animated: true, fallback: "🎶" })).toEqual({
			id: "123456",
			name: "obey_wave",
			animated: true,
		});
	});
});
