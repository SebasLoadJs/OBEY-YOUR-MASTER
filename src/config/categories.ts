/** OBEY uses one brand colour; the names and icons identify the categories. */
export const CATEGORIES = {
	community: { label: "Community", emoji: "👥", colour: "#be123c" },
	economy: { label: "Economy", emoji: "💰", colour: "#be123c" },
	casino: { label: "Casino", emoji: "🎰", colour: "#be123c" },
	fun: { label: "Fun", emoji: "🎮", colour: "#be123c" },
	games: { label: "Games", emoji: "🎯", colour: "#be123c" },
	info: { label: "Info", emoji: "📚", colour: "#be123c" },
	levelling: { label: "Levelling", emoji: "📈", colour: "#be123c" },
	moderation: { label: "Moderation", emoji: "🛡️", colour: "#be123c" },
	music: { label: "Music", emoji: "🎵", colour: "#be123c" },
	settings: { label: "Settings", emoji: "⚙️", colour: "#be123c" },
	tickets: { label: "Tickets", emoji: "🎫", colour: "#be123c" },
	giveaway: { label: "Giveaways", emoji: "🎁", colour: "#be123c" },
	developer: { label: "Feedback", emoji: "💬", colour: "#be123c" },
	owner: { label: "Owner", emoji: "👑", colour: "#be123c" },
} as const;

export type Category = keyof typeof CATEGORIES;

export const ALL_CATEGORIES = Object.keys(CATEGORIES) as Category[];

export const HIDDEN_CATEGORIES: Category[] = ["owner"];

export function isCategory(value: string): value is Category {
	return value in CATEGORIES;
}

export function categoryLabel(category: Category): string {
	return CATEGORIES[category].label;
}

export function categoryEmoji(category: Category): string {
	return CATEGORIES[category].emoji;
}
