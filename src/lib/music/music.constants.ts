import { type MusicSource } from "@lib/music/music.types";

export const MIN_VOLUME = 0;

/** Past this the filter clips rather than getting louder, so it is a ceiling rather than a preference. */
export const MAX_VOLUME = 200;

export const MUSIC_ID = "music";

/** Its own handler rather than one of the player's buttons, because anybody in the channel may add a song. */
export const MUSIC_ADD_ID = "musicadd";

export const MUSIC_SOURCES = ["youtube", "soundcloud", "spotify", "other"] as const;

/** Each source by name, as the panel, the card, the typeahead and the status page all write it. */
export const MUSIC_SOURCE_NAMES: Record<MusicSource, string> = {
	youtube: "YouTube",
	soundcloud: "SoundCloud",
	spotify: "Spotify",
	other: "the web",
};

export const LOOP_MODES = ["off", "track", "queue"] as const;

/** Discord refuses a choice whose name or value is longer than this. */
export const CHOICE_MAX = 100;

/** The one subcommand the gate can never close over, or a server that switched music off could not switch it on. */
export const MUSIC_SYSTEM_SUBCOMMAND = "system";
