import { ButtonStyle } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	sectionWithThumbnail,
	text,
	withoutPings,
} from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { formatClock, truncate } from "@lib/format/format.util";
import { MUSIC_ADD_ID, MUSIC_ID } from "@lib/music/music.constants";
import { type MusicPlayerSnapshot, type MusicPlayerTrack } from "@testify/shared";

const PAGE_SIZE = 5;

const STATUS: Record<MusicPlayerSnapshot["status"], string> = {
	disconnected: "Disconnected",
	connecting: "Connecting to voice",
	idle: "Queue finished",
	loading: "Loading track",
	playing: "Now playing",
	paused: "Paused",
	recovering: "Reconnecting audio",
	stopping: "Stopping",
	error: "Playback error",
};

function title(track: MusicPlayerTrack): string {
	const author = track.author.trim() === "" ? "" : ` — ${truncate(track.author, 40)}`;
	const length = track.length > 0 ? formatClock(track.length) : "live";
	return `**${truncate(track.title, 70)}**${author} · ${length}`;
}

/** The Discord panel consumes the published NyxLink state directly. */
export function musicLivePanel(state: MusicPlayerSnapshot, userId: string, page = 0, note?: string): ContainerMessage {
	const parts: ContainerPart[] = [text(`## ${emojiText("queue")} ${STATUS[state.status]}`)];
	if (note !== undefined) parts.push(text(`-# ${note}`));
	if (state.error) parts.push(text(`-# Audio: ${state.error}`));
	const current = state.current;
	if (current === null) {
		parts.push(
			text(state.queueTotal === 0 ? "Nothing is playing. Add a song or use `/play`." : "Waiting for the next track."),
		);
	} else {
		const progress = `${formatClock(current.elapsed)} / ${current.length > 0 ? formatClock(current.length) : "live"}`;
		const content = `${title(current)}\n-# ${progress} · ${emojiText("volume")} ${String(state.volume)}% · ${emojiText("loop")} ${state.loop}`;
		parts.push(current.artworkUrl === null ? text(content) : sectionWithThumbnail(content, current.artworkUrl));
	}

	parts.push(divider(), text(`**Up next** · ${String(state.queueTotal)} queued`));
	const pages = Math.max(1, Math.ceil(state.queueTotal / PAGE_SIZE));
	const shown = Math.max(0, Math.min(Number.isSafeInteger(page) ? page : 0, pages - 1));
	for (const [index, track] of state.queue.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE).entries()) {
		parts.push(text(`\`${String(shown * PAGE_SIZE + index + 1)}.\` ${title(track)}`));
	}
	if (state.queueTotal > state.queue.length) parts.push(text("-# More tracks are queued than this panel can display."));

	const playing = state.active && current !== null;
	parts.push(
		divider({ spacer: true }),
		row(
			button({
				id: customId(MUSIC_ID, "previous", userId),
				label: "Previous",
				emoji: emojiComponent("previous"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, state.paused ? "resume" : "pause", userId),
				label: state.paused ? "Resume" : "Pause",
				emoji: emojiComponent(state.paused ? "play" : "pause"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "skip", userId),
				label: "Skip",
				emoji: emojiComponent("skip"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "loop", userId),
				label: `Loop: ${state.loop}`,
				emoji: emojiComponent("loop"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "stop", userId),
				label: "Stop",
				emoji: emojiComponent("stop"),
				style: ButtonStyle.Danger,
				disabled: state.voiceChannelId === null,
			}),
		),
		row(
			button({ id: customId(MUSIC_ADD_ID, "open"), label: "Add to queue", emoji: "➕", style: ButtonStyle.Primary }),
			button({
				id: customId(MUSIC_ID, "shuffle", userId),
				label: "Shuffle",
				emoji: emojiComponent("shuffle"),
				disabled: state.queueTotal < 2,
			}),
			button({
				id: customId(MUSIC_ID, "volume", String(Math.max(0, state.volume - 10)), userId),
				label: "-10%",
				emoji: emojiComponent("volumeDown"),
				disabled: !playing || state.volume <= 0,
			}),
			button({
				id: customId(MUSIC_ID, "volume", String(Math.min(200, state.volume + 10)), userId),
				label: "+10%",
				emoji: emojiComponent("volume"),
				disabled: !playing || state.volume >= 200,
			}),
			button({ id: customId(MUSIC_ID, "refresh", userId), label: "Refresh", emoji: emojiComponent("unlock") }),
		),
	);
	if (pages > 1) {
		parts.push(
			row(
				button({ id: customId(MUSIC_ID, "page", shown - 1, userId), label: "Previous page", disabled: shown === 0 }),
				button({
					id: customId(MUSIC_ID, "page", shown, userId),
					label: `${String(shown + 1)}/${String(pages)}`,
					disabled: true,
				}),
				button({ id: customId(MUSIC_ID, "page", shown + 1, userId), label: "Next page", disabled: shown >= pages - 1 }),
			),
		);
	}
	return withoutPings(containerMessage(container({ category: "music", parts })));
}
