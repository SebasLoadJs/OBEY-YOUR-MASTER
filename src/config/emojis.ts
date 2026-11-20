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
export const EMOJIS = {
	success: { id: "1571042392226668576", name: "obey_success_ebdc2124", fallback: theme.emoji.success },
	error: { id: "1571042436275249342", name: "obey_error_c779ac6d", fallback: theme.emoji.error },
	warning: { id: "1571042437382537297", name: "obey_warning_4ed9af58", fallback: theme.emoji.warning },
	info: { id: "1571042389450170509", name: "obey_bell_4349fa13", fallback: theme.emoji.info },

	play: { id: "1571042382882021396", name: "obey_play_70b55157", fallback: "▶️" },
	playing: { id: "1559654904153505962", name: "obey_motion_reproducien_5b3b93c6", animated: true, fallback: "🎶" },
	loading: { id: "1559654890362634301", name: "obey_motion_cargando_bc5d0145", animated: true, fallback: "⏳" },
	pause: { id: "1571042500523720775", name: "obey_pause_ec6d2936", fallback: "⏸️" },
	previous: { id: "1571042402133741598", name: "obey_previous_b20a89a8", fallback: theme.emoji.previous },
	skip: { id: "1571042403081658440", name: "obey_skip_19b89073", fallback: theme.emoji.next },
	stop: { id: "1571042404440739956", name: "obey_stop_c0f90250", fallback: "⏹️" },
	loop: { id: "1571042385667035217", name: "obey_repeat_76ed2352", fallback: "🔁" },
	repeatOne: { id: "1571042415194673282", name: "obey_repeat_one_0820d9c7", fallback: "🔂" },
	shuffle: { id: "1571042384417132658", name: "obey_shuffle_8ec6a5d9", fallback: "🔀" },
	queue: { id: "1571042409461325915", name: "obey_queue_99a7a04b", fallback: "🎶" },
	volume: { id: "1571042504625881131", name: "obey_volume_7da49c92", fallback: "🔊" },
	volumeDown: { id: "1571042406000762910", name: "obey_vol_down_ea1c3ab1", fallback: "🔉" },
	volumeUp: { id: "1571042407124836382", name: "obey_vol_up_7da49c92", fallback: "🔊" },
	rewind: { id: "1571042518630408232", name: "obey_rewind_9df998f3", fallback: "⏪" },
	forward: { id: "1571042520023044176", name: "obey_forward_511df200", fallback: "⏩" },
	headphones: { id: "1571042521386188850", name: "obey_headphones_fd95263f", fallback: "🎧" },
	microphone: { id: "1571042475793981602", name: "obey_microphone_4e6f1804", fallback: "🎤" },
	voice: { id: "1571042503438630922", name: "obey_voice_4e6f1804", fallback: "🔊" },
	mute: { id: "1571042408085463073", name: "obey_mute_a25d1eda", fallback: "🔇" },
	live: { id: "1571042526587129928", name: "obey_live_fb744422", fallback: "📡" },
	autoplay: { id: "1571042386975395940", name: "obey_autoplay_3a0ee8b4", fallback: "♾️" },
	music: { id: "1571042512758509570", name: "obey_music_451936d8", fallback: "🎵" },
	album: { id: "1571042412850192444", name: "obey_album_35f12b60", fallback: "💿" },
	artist: { id: "1571042452935282838", name: "obey_profile_a9df4e85", fallback: "🎤" },
	lyrics: { id: "1571042410610303017", name: "obey_lyrics_61a10991", fallback: "📜" },
	equalizer: { id: "1571042523021844661", name: "obey_equalizer_1af05dc8", fallback: "🎛️" },
	radio: { id: "1571042414041366649", name: "obey_radio_ed0727c9", fallback: "📻" },
	heart: { id: "1571042497314955305", name: "obey_heart_3371665b", fallback: "❤️" },
	fire: { id: "1571042566135087114", name: "obey_fire_d10b9771", fallback: "🔥" },
	star: { id: "1559654855851909280", name: "obey_star_ccec2e16", fallback: "🌟" },
	video: { id: "1571042748004311090", name: "obey_video_bf8b1a5f", fallback: "🎥" },
	blueprint: { id: "1571042465237176446", name: "obey_blueprint_0752a650", fallback: "👷" },
	template: { id: "1571042466906509313", name: "obey_template_519cc08f", fallback: "📐" },
	channel: { id: "1571042478952550400", name: "obey_channel_aba018b7", fallback: "📢" },
	arrowRight: { id: "1571042579678625933", name: "obey_arrow_right_ca732c57", fallback: "➡️" },
	new: { id: "1571042732825256017", name: "obey_new_389f775a", fallback: "🆕" },
	pagePrevious: { id: "1571042481750151249", name: "obey_page_previous_bccfb64d", fallback: "◀️" },
	pageNext: { id: "1571042482991403100", name: "obey_page_next_ec96bd72", fallback: "▶️" },
	back: { id: "1571042578332123177", name: "obey_arrow_left_7c7aadd4", fallback: "⬅️" },
	brandSpotify: { id: "1571042757529706598", name: "obey_brand_spotify_0957b520", fallback: "🟢" },
	brandYoutube: { id: "1571042758980800532", name: "obey_brand_youtube_7f2a2b0d", fallback: "🔴" },
	brandYoutubemusic: { id: "1571042760100945963", name: "obey_brand_youtubemusic_0461decf", fallback: "🔴" },
	brandApplemusic: { id: "1571042761346515094", name: "obey_brand_applemusic_21b7f45c", fallback: "🍎" },
	brandSoundcloud: { id: "1571042762470457344", name: "obey_brand_soundcloud_f7e66778", fallback: "🟠" },
	brandDeezer: { id: "1571042763603185674", name: "obey_brand_deezer_cb0c40cb", fallback: "🟣" },
	brandTwitch: { id: "1571042765184434217", name: "obey_brand_twitch_aa610e9a", fallback: "🟣" },
	brandBandcamp: { id: "1571042766895579146", name: "obey_brand_bandcamp_97f6ca64", fallback: "🔵" },

	ban: { id: "1571042446282989628", name: "obey_gavel_3137154c", fallback: "🔨" },
	kick: { id: "1571042443170816032", name: "obey_exit_5cb17bda", fallback: "🚪" },
	warn: { id: "1571042437382537297", name: "obey_warning_4ed9af58", fallback: theme.emoji.warning },
	shield: { id: "1571042388422561872", name: "obey_shield_edffd8c9", fallback: theme.emoji.moderation },

	ticket: { id: "1571042380390334484", name: "obey_ticket_eee9d2de", fallback: "🎫" },
	close: { id: "1571042419854811249", name: "obey_close_f4f0f746", fallback: "📪" },
	lock: { id: "1571042439408652420", name: "obey_lock_b9373e3f", fallback: "🔒" },
	unlock: { id: "1571042421037334628", name: "obey_reopen_4df79012", fallback: "🔄" },
	claim: { id: "1571042416343916656", name: "obey_claim_5893bb24", fallback: "👋" },
	settings: { id: "1571042470966337636", name: "obey_settings_55159a47", fallback: "⚙️" },
	roles: { id: "1571042444982747196", name: "obey_roles_25ff1cca", fallback: "👥" },
	coin: { id: "1571042454025670656", name: "obey_coins_6954e0a4", fallback: theme.emoji.coin },
	rob: { id: "1571042741570502677", name: "obey_rob_0a99151b", fallback: "💰" },
	cake: { id: "1560097340616867990", name: "obey_cake_6381d7cd", fallback: "🎂" },
	boost: { id: "1560097328738861106", name: "obey_boost_0cc0959d", fallback: "💎" },
	crown: { id: "1560097327597887629", name: "obey_crown_937621a7", fallback: "👑" },
	chart: { id: "1571042464029085696", name: "obey_chart_b8df2071", fallback: "📈" },
	bot: { id: "1571042516407427152", name: "obey_bot_f6911fa4", fallback: "🤖" },
	search: { id: "1571042411722055861", name: "obey_search_a5ceffdd", fallback: "🔍" },
	clock: { id: "1571042515241541762", name: "obey_clock_a40d8fb1", fallback: "🕒" },
	favorite: { id: "1559654902840692736", name: "obey_motion_favorito_1bb961e6", animated: true, fallback: "❤️" },
	successMotion: { id: "1559654893243867176", name: "obey_motion_exito_6ffcbc50", animated: true, fallback: "✅" },
	specialCard: { id: "1559654891905876088", name: "obey_motion_carta_espec_107ff923", animated: true, fallback: "🃏" },
	ticketWaiting: {
		id: "1559654905726369932",
		name: "obey_motion_ticket_espe_47ebadbd",
		animated: true,
		fallback: "⏳",
	},
	ticketActive: { id: "1559654907068293180", name: "obey_motion_ticket_aten_6ce0e34e", animated: true, fallback: "🎫" },
	ticketConfirm: {
		id: "1559654908481773638",
		name: "obey_motion_ticket_conf_abeae545",
		animated: true,
		fallback: "✅",
	},
	help: { id: "1571042561944981565", name: "obey_book_6d3c0c6d", fallback: "📚" },
} as const satisfies Record<string, EmojiEntry>;

export type EmojiKey = keyof typeof EMOJIS;

/** Textual emoji for embeds, messages, and headings (`<:name:id>` or `<a:name:id>` when published). */
export function formatEmojiEntry(entry: EmojiEntry): string {
	if (!entry.id) return entry.fallback;
	return entry.animated ? `<a:${entry.name}:${entry.id}>` : `<:${entry.name}:${entry.id}>`;
}

export function emojiText(key: EmojiKey): string {
	return formatEmojiEntry(EMOJIS[key]);
}

/** Component-safe emoji for buttons and select options (`{ id, name, animated }` or Unicode). */
export function resolveComponentEmoji(entry: EmojiEntry): ComponentEmojiResolvable {
	if (!entry.id) return entry.fallback;
	return { id: entry.id, name: entry.name, ...(entry.animated ? { animated: true } : {}) };
}

export function emojiComponent(key: EmojiKey): ComponentEmojiResolvable {
	return resolveComponentEmoji(EMOJIS[key]);
}
