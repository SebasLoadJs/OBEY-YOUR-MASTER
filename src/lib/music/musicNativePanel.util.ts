import { type ContainerMessage } from "@lib/discord/discord.types";
import { type MusicSource, type Track } from "@lib/music/music.types";
import { musicPanel, type PanelState } from "@lib/music/musicPanel.util";
import { type MusicPlayerSnapshot, type MusicPlayerTrack } from "@testify/shared";

function source(name: string): MusicSource {
	if (name === "youtube" || name === "youtubemusic") return "youtube";
	if (name === "soundcloud") return "soundcloud";
	if (name === "spotify") return "spotify";
	return "other";
}

function panelTrack(track: MusicPlayerTrack, fallbackRequester: string): Track {
	return {
		url: track.uri ?? "",
		title: track.title,
		author: track.author || null,
		durationMs: track.length > 0 ? track.length : null,
		thumbnail: track.artworkUrl,
		source: source(track.sourceName),
		requestedBy: track.requester ?? fallbackRequester,
	};
}

/** Bridges the NyxLink snapshot to the existing Discord controls without another queue. */
export function nativePanelState(snapshot: MusicPlayerSnapshot, userId: string, page = 0, note?: string): PanelState {
	const current = snapshot.current;
	const pending = snapshot.queue.map((track) => panelTrack(track, userId));
	const tracks = current === null ? pending : [panelTrack(current, userId), ...pending];
	const statusNote =
		note ??
		(snapshot.status === "error"
			? `Playback failed (${snapshot.error ?? "unknown"}). Try another track or check the audio node.`
			: snapshot.status === "connecting" || snapshot.status === "loading" || snapshot.status === "recovering"
				? `Player is ${snapshot.status}.`
				: snapshot.queueTotal > pending.length
					? `Showing ${String(pending.length)} of ${String(snapshot.queueTotal)} queued tracks.`
					: undefined);
	return {
		queue: { tracks, index: current === null ? -1 : 0, loop: snapshot.loop === "none" ? "off" : snapshot.loop },
		playedMs: current?.elapsed ?? 0,
		paused: snapshot.paused,
		page,
		volume: snapshot.volume,
		canSetVolume: true,
		...(statusNote === undefined ? {} : { note: statusNote }),
	};
}

export function nativeMusicPanel(
	snapshot: MusicPlayerSnapshot,
	userId: string,
	page = 0,
	note?: string,
): ContainerMessage {
	return musicPanel(nativePanelState(snapshot, userId, page, note), userId);
}
