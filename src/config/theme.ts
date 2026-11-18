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

	/** Published Discord Application Emojis with Unicode fallbacks where none is published. */
	emoji: {
		error: "<:obey_error_c779ac6d:1571042436275249342>",
		success: "<:obey_success_ebdc2124:1571042392226668576>",
		warning: "<:obey_warning_4ed9af58:1571042437382537297>",
		info: "<:obey_bell_4349fa13:1571042389450170509>",
		arrow: "<:obey_arrow_right_ca732c57:1571042579678625933>",
		auditLog: "<:obey_document_b8f68bdd:1571042447541280880>",
		coin: "<:obey_coins_6954e0a4:1571042454025670656>",
		bank: "<:obey_bank_d7c40b72:1571042509591683102>",
		wallet: "<:obey_wallet_6954e0a4:1571042505678389380>",
		confetti: "<:obey_gift_8c719ea6:1571042455048945824>",
		counting: "<:obey_ordinal_00bdf4f7:1571042734112907334>",
		moderation: "<:obey_shield_edffd8c9:1571042388422561872>",
		verify: "<:obey_verify_45c0ad84:1571042401026572450>",
		first: "<:obey_rewind_9df998f3:1571042518630408232>",
		previous: "<:obey_previous_b20a89a8:1571042402133741598>",
		next: "<:obey_skip_19b89073:1571042403081658440>",
		last: "<:obey_forward_511df200:1571042520023044176>",
		tick: "<:obey_success_ebdc2124:1571042392226668576>",
		maintenance: "<:obey_settings_55159a47:1571042470966337636>",
	},
} as const;

export function categoryColour(category: Category): ColorResolvable {
	return CATEGORIES[category].colour;
}
