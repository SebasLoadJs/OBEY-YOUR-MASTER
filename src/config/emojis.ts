import { type ComponentEmojiResolvable } from "discord.js";
import { theme } from "@config/theme";

export interface EmojiEntry {
	readonly id?: string;
	readonly name: string;
	readonly animated?: boolean;
	readonly fallback: string;
}

/**
 * Central semantic emoji registry for OBEY.
 * IDs remain optional until verified one-by-one against `client.application.emojis.fetch()`;
 * whenever `id` is absent, callers safely receive the Unicode `fallback`.
 */
export const OBEY_EMOJIS = {
	success: { name: "obey_confirm", fallback: theme.emoji.success },
	error: { name: "obey_error", fallback: theme.emoji.error },
	warning: { name: "obey_warning", fallback: theme.emoji.warning },
	info: { name: "obey_info", fallback: theme.emoji.info },

	play: { name: "obey_play", fallback: "▶️" },
	pause: { name: "obey_pause", fallback: "⏸️" },
	previous: { name: "obey_previous", fallback: theme.emoji.previous },
	skip: { name: "obey_skip", fallback: theme.emoji.next },
	stop: { name: "obey_stop", fallback: "⏹️" },
	loop: { name: "obey_loop", fallback: "🔁" },
	shuffle: { name: "obey_shuffle", fallback: "🔀" },
	queue: { name: "obey_queue", fallback: "🎶" },
	volume: { name: "obey_volume", fallback: "🔊" },
	autoplay: { name: "obey_autoplay", fallback: "♾️" },

	ban: { name: "obey_ban", fallback: "🔨" },
	kick: { name: "obey_kick", fallback: "👢" },
	warn: { name: "obey_warn", fallback: theme.emoji.warning },
	shield: { name: "obey_shield", fallback: theme.emoji.moderation },

	ticket: { name: "obey_ticket", fallback: "🎫" },
	coin: { name: "obey_coin", fallback: theme.emoji.coin },
	favorite: { name: "obey_favorite", fallback: "❤️" },
	help: { name: "obey_help", fallback: "📚" },
} as const satisfies Record<string, EmojiEntry>;

export type ObeyEmojiKey = keyof typeof OBEY_EMOJIS;

/** Textual emoji for embeds, messages, and headings (`<:name:id>` or `<a:name:id>` when published). */
export function formatEmojiEntry(entry: EmojiEntry): string {
	if (!entry.id) return entry.fallback;
	return entry.animated ? `<a:${entry.name}:${entry.id}>` : `<:${entry.name}:${entry.id}>`;
}

export function emojiText(key: ObeyEmojiKey): string {
	return formatEmojiEntry(OBEY_EMOJIS[key]);
}

/** Component-safe emoji for buttons and select options (`{ id, name, animated }` or Unicode). */
export function resolveComponentEmoji(entry: EmojiEntry): ComponentEmojiResolvable {
	if (!entry.id) return entry.fallback;
	return { id: entry.id, name: entry.name, ...(entry.animated ? { animated: true } : {}) };
}

export function emojiComponent(key: ObeyEmojiKey): ComponentEmojiResolvable {
	return resolveComponentEmoji(OBEY_EMOJIS[key]);
}
