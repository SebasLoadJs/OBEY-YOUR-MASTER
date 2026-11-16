import { type ColorResolvable } from "discord.js";
import { CATEGORIES, type Category } from "@config/categories";

export const theme = {
	author: "OBEY",
	repository: "https://github.com/melodiabl/OBEY-YOUR-MASTER",
	supportServer: "https://discord.gg/NaNXXUDsTU",

	/** The only place a colour is written. Everything else names one of these. */
	colours: {
		default: "#be123c",
		error: "Red",
		success: "Green",
		warning: "Yellow",
		info: "#be123c",
		audit: "#be123c",
		/** A moderator acted, rather than something merely changing. */
		severe: "DarkRed",
		/** Something left or ran out, which is neither a success nor a failure. */
		notice: "#be123c",
	} satisfies Record<string, ColorResolvable>,

	/** Plain Unicode only. */
	emoji: {
		error: "❌",
		success: "✅",
		warning: "⚠️",
		info: "ℹ️",
		arrow: "➜",
		auditLog: "📋",
		coin: "🪙",
		bank: "🏦",
		wallet: "👛",
		confetti: "🎉",
		counting: "🔢",
		moderation: "🛡️",
		verify: "🔓",
		first: "⏮️",
		previous: "◀️",
		next: "▶️",
		last: "⏭️",
		tick: "✔️",
		maintenance: "🛠️",
	},
} as const;

export function categoryColour(category: Category): ColorResolvable {
	return CATEGORIES[category].colour;
}
