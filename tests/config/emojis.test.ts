import { emojiComponent, emojiText, formatEmojiEntry, OBEY_EMOJIS, resolveComponentEmoji } from "@config/emojis";

describe("OBEY emoji registry", () => {
	it("resolves every registered key to either a custom Discord emoji or its Unicode fallback", () => {
		for (const key of Object.keys(OBEY_EMOJIS) as (keyof typeof OBEY_EMOJIS)[]) {
			const entry: { id?: string; name: string; animated?: boolean; fallback: string } = OBEY_EMOJIS[key];
			const text = emojiText(key);
			const component = emojiComponent(key);
			if (entry.id) {
				expect(text).toBe(entry.animated ? `<a:${entry.name}:${entry.id}>` : `<:${entry.name}:${entry.id}>`);
				expect(component).toEqual({
					id: entry.id,
					name: entry.name,
					...(entry.animated ? { animated: true } : {}),
				});
			} else {
				expect(text).toBe(entry.fallback);
				expect(component).toBe(entry.fallback);
			}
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
