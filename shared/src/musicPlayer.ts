export const MUSIC_PLAYBACK_STATES = [
	"disconnected",
	"connecting",
	"idle",
	"loading",
	"playing",
	"paused",
	"recovering",
	"stopping",
	"error",
] as const;

export type MusicPlaybackState = (typeof MUSIC_PLAYBACK_STATES)[number];

export interface MusicPlayerTrack {
	title: string;
	author: string;
	uri: string | null;
	artworkUrl: string | null;
	length: number;
	elapsed: number;
	sourceName: string;
	requester?: string;
}

export interface MusicPlayerSnapshot {
	guildId: string;
	sessionId: string;
	revision: number;
	status: MusicPlaybackState;
	active: boolean;
	updatedAt: number;
	voiceChannelId: string | null;
	textChannelId: string | null;
	current: MusicPlayerTrack | null;
	queue: MusicPlayerTrack[];
	queueTotal: number;
	paused: boolean;
	volume: number;
	loop: "none" | "track" | "queue";
	autoPlay?: boolean;
	filters?: string[];
	playbackId?: string;
	playbackRate?: number;
	clockRunning?: boolean;
	error?: string | null;
}

export interface MusicPlayerTick {
	guildId: string;
	sessionId: string;
	revision: number;
	playbackId?: string;
	updatedAt: number;
	elapsed: number;
	length: number;
	status: MusicPlaybackState;
	paused: boolean;
	clockRunning: boolean;
	playbackRate: number;
}

export type MusicTickResult = { kind: "applied"; snapshot: MusicPlayerSnapshot } | { kind: "refresh" };

/** A new session supersedes the previous one; revisions only compare within one session. */
export function newerMusicSnapshot(
	current: MusicPlayerSnapshot | null,
	incoming: MusicPlayerSnapshot,
): MusicPlayerSnapshot {
	if (current === null) return incoming;
	if (current.guildId !== incoming.guildId) return current;
	if (current.sessionId !== incoming.sessionId) return incoming;
	if (incoming.revision < current.revision) return current;
	if (incoming.revision === current.revision && incoming.updatedAt < current.updatedAt) return current;
	return incoming;
}

/** A tick changes progress only when it belongs to the displayed playback and queue revision. */
export function applyMusicTick(current: MusicPlayerSnapshot | null, tick: MusicPlayerTick): MusicTickResult {
	if (current === null) return { kind: "refresh" };
	if (
		current.current === null ||
		current.guildId !== tick.guildId ||
		current.sessionId !== tick.sessionId ||
		current.playbackId === undefined ||
		tick.playbackId === undefined ||
		current.playbackId !== tick.playbackId ||
		current.revision !== tick.revision ||
		!Number.isSafeInteger(tick.revision) ||
		!Number.isFinite(tick.elapsed) ||
		tick.elapsed < 0 ||
		!Number.isFinite(tick.length) ||
		tick.length < 0 ||
		!Number.isFinite(tick.updatedAt)
	)
		return { kind: "refresh" };

	return {
		kind: "applied",
		snapshot: {
			...current,
			status: tick.status,
			paused: tick.paused,
			clockRunning: tick.clockRunning,
			playbackRate: tick.playbackRate,
			updatedAt: tick.updatedAt,
			current: {
				...current.current,
				elapsed: Math.max(0, tick.length > 0 ? Math.min(tick.elapsed, tick.length) : tick.elapsed),
				length: Math.max(0, tick.length),
			},
		},
	};
}
