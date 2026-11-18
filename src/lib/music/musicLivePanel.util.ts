import { ButtonStyle } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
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

interface PanelCopy {
	status: Record<MusicPlayerSnapshot["status"], string>;
	live: string;
	empty: string;
	waiting: string;
	audioLabel: string;
	upNext: string;
	queued: string;
	moreQueued: string;
	previous: string;
	resume: string;
	pause: string;
	skip: string;
	loop: string;
	stop: string;
	addToQueue: string;
	shuffle: string;
	refresh: string;
	previousPage: string;
	nextPage: string;
}

const COPY: Record<"en" | "es", PanelCopy> = {
	en: {
		status: {
			disconnected: "Disconnected",
			connecting: "Connecting to voice",
			idle: "Queue finished",
			loading: "Loading track",
			playing: "Now playing",
			paused: "Paused",
			recovering: "Reconnecting audio",
			stopping: "Stopping",
			error: "Playback error",
		},
		live: "live",
		empty: "Nothing is playing. Add a song or use `/play`.",
		waiting: "Waiting for the next track.",
		audioLabel: "Audio",
		upNext: "Up next",
		queued: "queued",
		moreQueued: "More tracks are queued than this panel can display.",
		previous: "Previous",
		resume: "Resume",
		pause: "Pause",
		skip: "Skip",
		loop: "Loop",
		stop: "Stop",
		addToQueue: "Add to queue",
		shuffle: "Shuffle",
		refresh: "Refresh",
		previousPage: "Previous page",
		nextPage: "Next page",
	},
	es: {
		status: {
			disconnected: "Desconectado",
			connecting: "Conectando a voz",
			idle: "Cola finalizada",
			loading: "Cargando pista",
			playing: "Reproduciendo",
			paused: "En pausa",
			recovering: "Reconectando audio",
			stopping: "Deteniendo",
			error: "Error de reproducción",
		},
		live: "en vivo",
		empty: "No hay nada sonando. Añade una canción o usa `/play`.",
		waiting: "Esperando la siguiente pista.",
		audioLabel: "Audio",
		upNext: "A continuación",
		queued: "en cola",
		moreQueued: "Hay más pistas en cola de las que muestra este panel.",
		previous: "Anterior",
		resume: "Reanudar",
		pause: "Pausar",
		skip: "Saltar",
		loop: "Bucle",
		stop: "Detener",
		addToQueue: "Añadir a la cola",
		shuffle: "Aleatorio",
		refresh: "Actualizar",
		previousPage: "Página anterior",
		nextPage: "Página siguiente",
	},
};

function title(track: MusicPlayerTrack, liveLabel: string): string {
	const author = track.author.trim() === "" ? "" : ` — ${truncate(track.author, 40)}`;
	const length = track.length > 0 ? formatClock(track.length) : liveLabel;
	return `**${truncate(track.title, 70)}**${author} · ${length}`;
}

/** The Discord panel consumes the published NyxLink state directly. */
export function musicLivePanel(
	state: MusicPlayerSnapshot,
	userId: string,
	page = 0,
	note?: string,
	language: BotLanguage = "en",
): ContainerMessage {
	const copy = language === "es" ? COPY.es : COPY.en;
	const parts: ContainerPart[] = [text(`## ${emojiText("queue")} ${copy.status[state.status]}`)];
	if (note !== undefined) parts.push(text(`-# ${note}`));
	if (state.error) parts.push(text(`-# ${copy.audioLabel}: ${state.error}`));
	const current = state.current;
	if (current === null) {
		parts.push(text(state.queueTotal === 0 ? copy.empty : copy.waiting));
	} else {
		const progress = `${formatClock(current.elapsed)} / ${current.length > 0 ? formatClock(current.length) : copy.live}`;
		const content = `${title(current, copy.live)}\n-# ${progress} · ${emojiText("volume")} ${String(state.volume)}% · ${emojiText("loop")} ${state.loop}`;
		parts.push(current.artworkUrl === null ? text(content) : sectionWithThumbnail(content, current.artworkUrl));
	}

	parts.push(divider(), text(`**${copy.upNext}** · ${String(state.queueTotal)} ${copy.queued}`));
	const pages = Math.max(1, Math.ceil(state.queueTotal / PAGE_SIZE));
	const shown = Math.max(0, Math.min(Number.isSafeInteger(page) ? page : 0, pages - 1));
	for (const [index, track] of state.queue.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE).entries()) {
		parts.push(text(`\`${String(shown * PAGE_SIZE + index + 1)}.\` ${title(track, copy.live)}`));
	}
	if (state.queueTotal > state.queue.length) parts.push(text(`-# ${copy.moreQueued}`));

	const playing = state.active && current !== null;
	parts.push(
		divider({ spacer: true }),
		row(
			button({
				id: customId(MUSIC_ID, "previous", userId),
				label: copy.previous,
				emoji: emojiComponent("previous"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, state.paused ? "resume" : "pause", userId),
				label: state.paused ? copy.resume : copy.pause,
				emoji: emojiComponent(state.paused ? "play" : "pause"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "skip", userId),
				label: copy.skip,
				emoji: emojiComponent("skip"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "loop", userId),
				label: `${copy.loop}: ${state.loop}`,
				emoji: emojiComponent("loop"),
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "stop", userId),
				label: copy.stop,
				emoji: emojiComponent("stop"),
				style: ButtonStyle.Danger,
				disabled: state.voiceChannelId === null,
			}),
		),
		row(
			button({
				id: customId(MUSIC_ADD_ID, "open"),
				label: copy.addToQueue,
				emoji: "➕",
				style: ButtonStyle.Primary,
			}),
			button({
				id: customId(MUSIC_ID, "shuffle", userId),
				label: copy.shuffle,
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
			button({
				id: customId(MUSIC_ID, "refresh", userId),
				label: copy.refresh,
				emoji: emojiComponent("unlock"),
			}),
		),
	);
	if (pages > 1) {
		parts.push(
			row(
				button({
					id: customId(MUSIC_ID, "page", shown - 1, userId),
					label: copy.previousPage,
					disabled: shown === 0,
				}),
				button({
					id: customId(MUSIC_ID, "page", shown, userId),
					label: `${String(shown + 1)}/${String(pages)}`,
					disabled: true,
				}),
				button({
					id: customId(MUSIC_ID, "page", shown + 1, userId),
					label: copy.nextPage,
					disabled: shown >= pages - 1,
				}),
			),
		);
	}
	return withoutPings(containerMessage(container({ category: "music", parts })));
}
