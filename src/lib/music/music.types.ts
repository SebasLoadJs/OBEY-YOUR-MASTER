import { type MUSIC_SOURCES, type LOOP_MODES } from "@lib/music/music.constants";

export type MusicSource = (typeof MUSIC_SOURCES)[number];

export type Query =
	| { kind: "url"; url: string; source: MusicSource }
	/** `named` when the reader chose the service themselves, e.g. `yt:`, `sc:`, `sp:`, `am:`, `dz:`. */
	| { kind: "search"; terms: string; source: MusicSource; named?: boolean; nyxSource?: string };

export type LoopMode = (typeof LOOP_MODES)[number];
