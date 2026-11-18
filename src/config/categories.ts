/** One brand colour; the names and icons identify the categories. */
export const CATEGORIES = {
	community: { label: "Community", emoji: "<:obey_roles_25ff1cca:1571042444982747196>", colour: "#be123c" },
	economy: { label: "Economy", emoji: "<:obey_coins_6954e0a4:1571042454025670656>", colour: "#be123c" },
	casino: { label: "Casino", emoji: "<:obey_cards_707d73e0:1571042552327438489>", colour: "#be123c" },
	fun: { label: "Fun", emoji: "<:obey_star_ccec2e16:1559654855851909280>", colour: "#be123c" },
	games: { label: "Games", emoji: "<:obey_dice_f194ed47:1571042551472070746>", colour: "#be123c" },
	info: { label: "Info", emoji: "<:obey_book_6d3c0c6d:1571042561944981565>", colour: "#be123c" },
	levelling: { label: "Levelling", emoji: "<:obey_chart_b8df2071:1571042464029085696>", colour: "#be123c" },
	moderation: { label: "Moderation", emoji: "<:obey_shield_edffd8c9:1571042388422561872>", colour: "#be123c" },
	music: { label: "Music", emoji: "<:obey_music_451936d8:1571042512758509570>", colour: "#be123c" },
	settings: { label: "Settings", emoji: "<:obey_settings_55159a47:1571042470966337636>", colour: "#be123c" },
	tickets: { label: "Tickets", emoji: "<:obey_ticket_eee9d2de:1571042380390334484>", colour: "#be123c" },
	giveaway: { label: "Giveaways", emoji: "<:obey_gift_8c719ea6:1571042455048945824>", colour: "#be123c" },
	developer: { label: "Feedback", emoji: "<:obey_conversation_bc191be2:1571042460610723951>", colour: "#be123c" },
	owner: { label: "Owner", emoji: "<:obey_crown_937621a7:1560097327597887629>", colour: "#be123c" },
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
