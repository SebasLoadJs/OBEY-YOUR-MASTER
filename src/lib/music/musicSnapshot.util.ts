import { z } from "zod";
import { MUSIC_PLAYBACK_STATES, type MusicPlayerSnapshot, type MusicPlayerTrack } from "@testify/shared";

const trackSchema = z.object({
	title: z.string(),
	author: z.string(),
	uri: z.string().nullable(),
	artworkUrl: z.string().nullable(),
	length: z.number().finite().nonnegative(),
	elapsed: z.number().finite().nonnegative(),
	sourceName: z.string(),
	requester: z.string().optional(),
});

const publicStateSchema = z.object({
	guildId: z.string().regex(/^\d{17,20}$/),
	sessionId: z.uuid(),
	revision: z.number().int().nonnegative(),
	status: z.enum(MUSIC_PLAYBACK_STATES),
	active: z.boolean(),
	updatedAt: z.number().finite().nonnegative(),
	voiceChannelId: z.string().nullable(),
	textChannelId: z.string().nullable(),
	current: trackSchema.nullable().optional(),
	queue: z.array(trackSchema),
	queueTotal: z.number().int().nonnegative(),
	paused: z.boolean(),
	volume: z.number().finite().nonnegative(),
	loop: z.enum(["none", "track", "queue"]),
	playbackId: z.uuid().optional(),
	playbackRate: z.number().finite().positive().optional(),
	clockRunning: z.boolean().optional(),
});

function trackView(value: z.infer<typeof trackSchema>): MusicPlayerTrack {
	return {
		title: value.title,
		author: value.author,
		uri: value.uri,
		artworkUrl: value.artworkUrl,
		length: value.length,
		elapsed: value.elapsed,
		sourceName: value.sourceName,
		...(value.requester === undefined ? {} : { requester: value.requester }),
	};
}

/** The player includes the current track at queue[0]; the shared state keeps upcoming tracks separate. */
export function musicSnapshot(raw: unknown): MusicPlayerSnapshot {
	const state = publicStateSchema.parse(raw);
	const current = state.current ?? null;
	return {
		guildId: state.guildId,
		sessionId: state.sessionId,
		revision: state.revision,
		status: state.status,
		active: state.active,
		updatedAt: state.updatedAt,
		voiceChannelId: state.voiceChannelId,
		textChannelId: state.textChannelId,
		current: current === null ? null : trackView(current),
		queue: state.queue.slice(current === null ? 0 : 1).map(trackView),
		queueTotal: state.queueTotal,
		paused: state.paused,
		volume: state.volume,
		loop: state.loop,
		...(state.playbackId === undefined ? {} : { playbackId: state.playbackId }),
		...(state.playbackRate === undefined ? {} : { playbackRate: state.playbackRate }),
		...(state.clockRunning === undefined ? {} : { clockRunning: state.clockRunning }),
		...(state.status === "error" ? { error: "playback_failed" } : {}),
	};
}
