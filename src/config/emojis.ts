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
 * Verified IDs come from `client.application.emojis.fetch()` cross-referenced with `published-emojis.json`;
 * any entry without an `id` safely falls back to its Unicode `fallback`.
 */
export const OBEY_EMOJIS = {
	success: { id: "1571042392226668576", name: "obey_success_ebdc2124", fallback: theme.emoji.success },
	error: { id: "1571042436275249342", name: "obey_error_c779ac6d", fallback: theme.emoji.error },
	warning: { id: "1571042437382537297", name: "obey_warning_4ed9af58", fallback: theme.emoji.warning },
	info: { id: "1571042389450170509", name: "obey_bell_4349fa13", fallback: theme.emoji.info },

	play: { id: "1571042382882021396", name: "obey_play_70b55157", fallback: "▶️" },
	pause: { id: "1571042500523720775", name: "obey_pause_ec6d2936", fallback: "⏸️" },
	previous: { id: "1571042402133741598", name: "obey_previous_b20a89a8", fallback: theme.emoji.previous },
	skip: { id: "1571042403081658440", name: "obey_skip_19b89073", fallback: theme.emoji.next },
	stop: { id: "1571042404440739956", name: "obey_stop_c0f90250", fallback: "⏹️" },
	loop: { id: "1571042385667035217", name: "obey_repeat_76ed2352", fallback: "🔁" },
	shuffle: { id: "1571042384417132658", name: "obey_shuffle_8ec6a5d9", fallback: "🔀" },
	queue: { id: "1571042409461325915", name: "obey_queue_99a7a04b", fallback: "🎶" },
	volume: { id: "1571042504625881131", name: "obey_volume_7da49c92", fallback: "🔊" },
	autoplay: { id: "1571042386975395940", name: "obey_autoplay_3a0ee8b4", fallback: "♾️" },

	ban: { name: "obey_ban", fallback: "🔨" },
	kick: { name: "obey_kick", fallback: "👢" },
	warn: { id: "1571042437382537297", name: "obey_warning_4ed9af58", fallback: theme.emoji.warning },
	shield: { id: "1571042388422561872", name: "obey_shield_edffd8c9", fallback: theme.emoji.moderation },

	ticket: { id: "1571042380390334484", name: "obey_ticket_eee9d2de", fallback: "🎫" },
	coin: { id: "1571042454025670656", name: "obey_coins_6954e0a4", fallback: theme.emoji.coin },
	favorite: { id: "1559654902840692736", name: "obey_motion_favorito_1bb961e6", animated: true, fallback: "❤️" },
	help: { id: "1571042561944981565", name: "obey_book_6d3c0c6d", fallback: "📚" },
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
