import { ButtonStyle } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
import { customId } from "@core/button";
import { button, option, row, select, selectRow } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	gallery,
	sectionWithThumbnail,
	text,
	withoutPings,
} from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { formatClock, truncate } from "@lib/format/format.util";
import { MUSIC_ADD_ID, MUSIC_ID } from "@lib/music/music.constants";
import { MUSIC_FILTER_PRESETS } from "@lib/music/musicEngine.util";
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
	like: string;
	lyrics: string;
	autoplay: string;
	mix: string;
	ends: string;
	filterPlaceholder: string;
	filterClear: string;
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
		previous: "Prev",
		resume: "Resume",
		pause: "Pause",
		skip: "Skip",
		loop: "Loop",
		stop: "Stop",
		addToQueue: "Add",
		shuffle: "Shuffle",
		like: "Like",
		lyrics: "Lyrics",
		autoplay: "Autoplay",
		mix: "Mix",
		ends: "Ends",
		filterPlaceholder: "Apply audio filter…",
		filterClear: "Clear active filters",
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
		previous: "Ant.",
		resume: "Reanudar",
		pause: "Pausar",
		skip: "Saltar",
		loop: "Bucle",
		stop: "Detener",
		addToQueue: "Añadir",
		shuffle: "Aleatorio",
		like: "Me gusta",
		lyrics: "Letras",
		autoplay: "Autoplay",
		mix: "Mix",
		ends: "Termina",
		filterPlaceholder: "Aplicar filtro de audio…",
		filterClear: "Limpiar filtros activos",
	},
};

function platformMeta(sourceName: string, uri: string | null, paused: boolean): { accent: number; badge: string } {
	const key = `${sourceName} ${uri ?? ""}`.toLowerCase();
	let badge = emojiText("music");
	let accent = 0x5865f2;
	if (key.includes("spotify")) {
		badge = emojiText("brandSpotify");
		accent = 0x1db954;
	} else if (key.includes("deezer")) {
		badge = emojiText("brandDeezer");
		accent = 0xa238ff;
	} else if (key.includes("apple")) {
		badge = emojiText("brandApplemusic");
		accent = 0xfa243c;
	} else if (key.includes("soundcloud")) {
		badge = emojiText("brandSoundcloud");
		accent = 0xff5500;
	} else if (key.includes("twitch")) {
		badge = emojiText("brandTwitch");
		accent = 0x9146ff;
	} else if (key.includes("bandcamp")) {
		badge = emojiText("brandBandcamp");
		accent = 0x629aa9;
	} else if (key.includes("youtubemusic")) {
		badge = emojiText("brandYoutubemusic");
		accent = 0xff0000;
	} else if (key.includes("youtube") || key.includes("youtu.be")) {
		badge = emojiText("brandYoutube");
		accent = 0xff0000;
	}
	return { accent: paused ? 0x4f545c : accent, badge };
}

function progressBar(elapsed: number, length: number, slots = 12): string {
	if (length <= 0) return `\`${"━".repeat(slots)}\``;
	const ratio = Math.max(0, Math.min(1, elapsed / length));
	const dot = Math.min(slots - 1, Math.floor(ratio * slots));
	return `\`${"━".repeat(dot)}●${"─".repeat(Math.max(0, slots - 1 - dot))}\``;
}

function title(track: MusicPlayerTrack, liveLabel: string): string {
	const author = track.author.trim() === "" ? "" : ` — ${truncate(track.author, 40)}`;
	const length = track.length > 0 ? formatClock(track.length) : liveLabel;
	return `**${truncate(track.title, 70)}**${author} · ${length}`;
}

/** The Discord panel consumes the published NyxLink state directly with divided controls & optional Canvas card. */
export function musicLivePanel(
	state: MusicPlayerSnapshot,
	userId: string,
	page = 0,
	note?: string,
	language: BotLanguage = "en",
	hasCanvas = false,
): ContainerMessage {
	const copy = language === "es" ? COPY.es : COPY.en;
	const current = state.current;
	const platform = platformMeta(current?.sourceName ?? "", current?.uri ?? null, state.paused);
	const headerIcon =
		current === null
			? emojiText("queue")
			: state.status === "loading" || state.status === "connecting" || state.status === "recovering"
				? `${platform.badge} ${emojiText("loading")}`
				: state.status === "playing"
					? `${platform.badge} ${emojiText("playing")}`
					: platform.badge;
	const parts: ContainerPart[] = [text(`## ${headerIcon} ${copy.status[state.status]}`)];
	if (note !== undefined) parts.push(text(`-# ${note}`));
	if (state.error) parts.push(text(`-# ${copy.audioLabel}: ${state.error}`));

	if (current === null) {
		parts.push(text(state.queueTotal === 0 ? copy.empty : copy.waiting));
	} else {
		const progress = `${formatClock(current.elapsed)} / ${current.length > 0 ? formatClock(current.length) : copy.live}`;
		const bar = progressBar(current.elapsed, current.length);
		const ends =
			current.length > 0 && !state.paused && state.clockRunning !== false
				? ` · ${copy.ends} <t:${String(Math.floor((Date.now() + Math.max(0, current.length - current.elapsed)) / 1_000))}:R>`
				: "";
		const extras: string[] = [];
		if (state.autoPlay === true) extras.push(`${emojiText("autoplay")} Autoplay`);
		if (state.filters !== undefined && state.filters.length > 0) {
			extras.push(`${emojiText("equalizer")} ${state.filters.join(", ")}`);
		}
		const extraLine = extras.length > 0 ? `\n-# ${extras.join(" · ")}` : "";
		const content = `${title(current, copy.live)}\n${bar} \`${progress}\`${ends}\n-# ${emojiText("volume")} ${String(state.volume)}% · ${emojiText("loop")} ${state.loop}${extraLine}`;

		if (hasCanvas) {
			parts.push(text(content), gallery("attachment://now-playing.jpg", `${current.title} — ${current.author}`));
		} else {
			parts.push(current.artworkUrl === null ? text(content) : sectionWithThumbnail(content, current.artworkUrl));
		}
	}

	parts.push(divider(), text(`**${copy.upNext}** · ${String(state.queueTotal)} ${copy.queued}`));
	const pages = Math.max(1, Math.ceil(state.queueTotal / PAGE_SIZE));
	const shown = Math.max(0, Math.min(Number.isSafeInteger(page) ? page : 0, pages - 1));
	for (const [index, track] of state.queue.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE).entries()) {
		parts.push(text(`\`${String(shown * PAGE_SIZE + index + 1)}.\` ${title(track, copy.live)}`));
	}
	if (state.queueTotal > state.queue.length) parts.push(text(`-# ${copy.moreQueued}`));

	const playing = state.active && current !== null;
	const activeFilterSet = new Set(state.filters ?? []);
	parts.push(
		divider({ spacer: true }),
		// Row 1: Playback transport
		row(
			button({
				id: customId(MUSIC_ID, "shuffle", userId),
				label: copy.shuffle,
				emoji: emojiComponent("shuffle"),
				disabled: state.queueTotal < 2,
			}),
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
				style: state.paused ? ButtonStyle.Success : ButtonStyle.Primary,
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
				emoji: emojiComponent(state.loop === "track" ? "repeatOne" : "loop"),
				style:
					state.loop === "track"
						? ButtonStyle.Success
						: state.loop === "queue"
							? ButtonStyle.Primary
							: ButtonStyle.Secondary,
				disabled: !playing,
			}),
		),
		// Row 2: Audio volume, Favorites, Live Lyrics & Quick Add modal
		row(
			button({
				id: customId(MUSIC_ID, "volume", String(Math.max(0, state.volume - 10)), userId),
				label: "-10%",
				emoji: emojiComponent("volumeDown"),
				disabled: !playing || state.volume <= 0,
			}),
			button({
				id: customId(MUSIC_ID, "volume", String(Math.min(200, state.volume + 10)), userId),
				label: "+10%",
				emoji: emojiComponent("volumeUp"),
				disabled: !playing || state.volume >= 200,
			}),
			button({
				id: customId(MUSIC_ID, "like", userId),
				label: copy.like,
				emoji: emojiComponent("heart"),
				disabled: current === null,
			}),
			button({
				id: customId(MUSIC_ID, "lyrics", userId),
				label: copy.lyrics,
				emoji: emojiComponent("lyrics"),
				disabled: current === null,
			}),
			button({
				id: customId(MUSIC_ADD_ID, "open"),
				label: copy.addToQueue,
				emoji: emojiComponent("music"),
				style: ButtonStyle.Primary,
			}),
		),
		// Row 3: Session features (Autoplay, Mix), Queue Pagination & Stop
		row(
			button({
				id: customId(MUSIC_ID, "autoplay", userId),
				label: copy.autoplay,
				emoji: emojiComponent("autoplay"),
				style: state.autoPlay === true ? ButtonStyle.Success : ButtonStyle.Secondary,
				disabled: !playing,
			}),
			button({
				id: customId(MUSIC_ID, "mix", userId),
				label: copy.mix,
				emoji: emojiComponent("fire"),
				disabled: current === null,
			}),
			button({
				id: customId(MUSIC_ID, "page", shown - 1, userId),
				emoji: emojiComponent("pagePrevious"),
				disabled: pages <= 1 || shown === 0,
			}),
			button({
				id: customId(MUSIC_ID, "page", shown + 1, userId),
				emoji: emojiComponent("pageNext"),
				disabled: pages <= 1 || shown >= pages - 1,
			}),
			button({
				id: customId(MUSIC_ID, "stop", userId),
				label: copy.stop,
				emoji: emojiComponent("stop"),
				style: ButtonStyle.Danger,
				disabled: state.voiceChannelId === null,
			}),
		),
		// Row 4: Quick Audio Filters Select Menu
		selectRow(
			select({
				id: customId(MUSIC_ID, "filter", userId),
				placeholder: copy.filterPlaceholder,
				disabled: !playing,
				options: MUSIC_FILTER_PRESETS.map((preset) =>
					option({
						label: preset === "clear" ? copy.filterClear : preset,
						value: preset,
						emoji: emojiComponent(preset === "clear" ? "close" : "equalizer"),
						selected: preset !== "clear" && activeFilterSet.has(preset),
					}),
				),
			}),
		),
	);

	return withoutPings(containerMessage(container({ accent: platform.accent, parts })));
}
