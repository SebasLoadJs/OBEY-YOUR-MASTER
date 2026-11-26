import { type MessageComponentInteraction, Message } from "discord.js";
import { emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
import { type TestifyClient } from "@core/client";
import { type CommandInput } from "@core/command";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { reply } from "@lib/discord/reply.util";
import { formatClock, truncate } from "@lib/format/format.util";
import { type MusicEngine } from "@lib/music/musicEngine.util";
import { fetchTrackLyrics, type LyricLine } from "@lib/music/musicLyrics.util";
import { type MusicPlayerSnapshot } from "@testify/shared";

interface LiveSession {
	guildId: string;
	message: Message;
	language: BotLanguage;
	lines: LyricLine[];
	plain: string | null;
	playbackId: string | undefined;
	lastLineIndex: number;
	lastPaused: boolean;
	lastEditAt: number;
	timer: ReturnType<typeof setInterval>;
	unsubscribe: () => void;
	stopped: boolean;
}

interface LiveCopy {
	title: (song: string) => string;
	intro: string;
	lineOf: (line: number, total: number) => string;
	noSync: string;
	plainFooter: string;
	stopped: string;
	paused: string;
}

const COPY: Record<"en" | "es", LiveCopy> = {
	en: {
		title: (song) => `Live Lyrics · ${song}`,
		intro: "Intro · synced",
		lineOf: (line, total) => `Line ${String(line)}/${String(total)} · synced`,
		noSync: "This track does not have synced lyrics.",
		plainFooter: "Plain lyrics · timestamps unavailable for this track",
		stopped: "Live karaoke lyrics stopped.",
		paused: "Paused",
	},
	es: {
		title: (song) => `Letras en vivo · ${song}`,
		intro: "Introducción · sincronizado",
		lineOf: (line, total) => `Línea ${String(line)}/${String(total)} · sincronizado`,
		noSync: "Esta canción no tiene letras sincronizadas.",
		plainFooter: "Letra sin sincronización temporal",
		stopped: "Letras en vivo detenidas.",
		paused: "En pausa",
	},
};

const WINDOW_SIZE = 7;
const TICK_MS = 1_000;
const MIN_EDIT_INTERVAL_MS = 900;
const sessions = new Map<string, LiveSession>();

/** Finds the active lyric line index for the current playback position in milliseconds. */
export function activeLyricIndex(lines: LyricLine[], positionMs: number): number {
	if (lines.length === 0) return -1;
	let index = -1;
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (line !== undefined && line.ms <= positionMs) index = i;
		else break;
	}
	return index;
}

function estimatePositionMs(snapshot: MusicPlayerSnapshot): number {
	const current = snapshot.current;
	if (current === null) return 0;
	if (snapshot.paused || snapshot.status !== "playing") return current.elapsed;
	const delta = Math.max(0, Date.now() - snapshot.updatedAt);
	return current.length > 0 ? Math.min(current.length, current.elapsed + delta) : current.elapsed + delta;
}

function renderLiveLyrics(
	snapshot: MusicPlayerSnapshot,
	lines: LyricLine[],
	plain: string | null,
	language: BotLanguage,
) {
	const copy = language === "es" ? COPY.es : COPY.en;
	const songTitle = truncate(snapshot.current?.title ?? "OBEY", 70);
	const header = `## ${emojiText("lyrics")} ${copy.title(songTitle)}`;

	if (lines.length === 0) {
		if (plain !== null && plain.trim().length > 0) {
			return containerMessage(
				container({
					category: "music",
					parts: [text(header), text(truncate(plain.trim(), 1_500)), divider(), text(`-# ${copy.plainFooter}`)],
				}),
			);
		}
		return containerMessage(container({ category: "music", parts: [text(header), text(copy.noSync)] }));
	}

	const pos = estimatePositionMs(snapshot);
	const idx = activeLyricIndex(lines, pos);
	const half = Math.floor(WINDOW_SIZE / 2);
	let start = Math.max(0, Math.max(0, idx) - half);
	const end = Math.min(lines.length, start + WINDOW_SIZE);
	start = Math.max(0, end - WINDOW_SIZE);

	const body = lines
		.slice(start, end)
		.map((line, offset) => {
			const lineText = !line.text || line.text === "♪" ? emojiText("music") : line.text;
			return start + offset === idx ? `**${emojiText("arrowRight")} ${lineText}**` : `  ${lineText}`;
		})
		.join("\n");

	const timeInfo =
		snapshot.current !== null && snapshot.current.length > 0
			? `${formatClock(pos)} / ${formatClock(snapshot.current.length)}`
			: formatClock(pos);
	const baseFooter = idx < 0 ? copy.intro : copy.lineOf(idx + 1, lines.length);
	const footerText = `${baseFooter} · ${timeInfo}${snapshot.paused ? ` · ${copy.paused}` : ""}`;

	return containerMessage(
		container({
			category: "music",
			parts: [text(header), text(body || emojiText("music")), divider(), text(`-# ${footerText}`)],
		}),
	);
}

export function stopLiveLyrics(guildId: string): boolean {
	const session = sessions.get(guildId);
	if (session === undefined) return false;
	session.stopped = true;
	clearInterval(session.timer);
	session.unsubscribe();
	sessions.delete(guildId);
	return true;
}

async function loadLyricsFor(
	engine: MusicEngine,
	snapshot: MusicPlayerSnapshot,
): Promise<{ lines: LyricLine[]; plain: string | null }> {
	const current = snapshot.current;
	if (current === null) return { lines: [], plain: null };
	const nodeLyrics = await engine.loadNodeLyrics(snapshot.guildId).catch(() => null);
	if (nodeLyrics !== null && (nodeLyrics.synced || nodeLyrics.plain !== null)) {
		return { lines: nodeLyrics.synced ? nodeLyrics.lines : [], plain: nodeLyrics.plain };
	}
	const result = await fetchTrackLyrics({
		title: current.title,
		...(current.author ? { author: current.author } : {}),
		...(current.length > 0 ? { durationMs: current.length } : {}),
	});
	return { lines: result.synced ? result.lines : [], plain: result.plain };
}

async function dispatchLyrics(
	target: CommandInput | MessageComponentInteraction,
	payload: ContainerMessage,
	asFollowUp: boolean,
): Promise<Message | null> {
	if (asFollowUp) {
		try {
			const channel = target.channel;
			if (channel?.isSendable() === true) {
				return await channel.send(payload);
			}
		} catch {
			return null;
		}
		return null;
	}
	await reply(target as CommandInput, payload);
	try {
		const fetched = await (target as CommandInput).fetchReply();
		return fetched instanceof Message ? (fetched as Message) : null;
	} catch {
		return null;
	}
}

/** Toggles a live synced karaoke lyrics panel for the guild's active player. */
export async function toggleLiveLyrics(
	interaction: CommandInput | MessageComponentInteraction,
	client: TestifyClient,
	engine: MusicEngine,
	guildId: string,
	language: BotLanguage,
	asFollowUp = false,
): Promise<boolean> {
	const copy = language === "es" ? COPY.es : COPY.en;
	if (stopLiveLyrics(guildId)) {
		if (!asFollowUp) {
			await dispatchLyrics(
				interaction,
				containerMessage(container({ category: "music", parts: [text(copy.stopped)] })),
				false,
			);
		}
		return false;
	}

	const initial = engine.snapshot(guildId);
	if (initial.current === null) {
		await dispatchLyrics(
			interaction,
			containerMessage(container({ category: "music", parts: [text(copy.noSync)] })),
			asFollowUp,
		);
		return false;
	}

	const loaded = await loadLyricsFor(engine, initial);
	const message = await dispatchLyrics(
		interaction,
		renderLiveLyrics(initial, loaded.lines, loaded.plain, language),
		asFollowUp,
	);
	if (message === null) return false;

	const session: LiveSession = {
		guildId,
		message,
		language,
		lines: loaded.lines,
		plain: loaded.plain,
		playbackId: initial.playbackId,
		lastLineIndex: activeLyricIndex(loaded.lines, estimatePositionMs(initial)),
		lastPaused: initial.paused,
		lastEditAt: Date.now(),
		stopped: false,
		timer: setInterval(() => {
			void tickSession(client, engine, session, false);
		}, TICK_MS),
		unsubscribe: engine.subscribe((snapshot) => {
			if (snapshot.guildId !== guildId || session.stopped) return;
			if (!snapshot.active && snapshot.status === "disconnected") {
				stopLiveLyrics(guildId);
				void session.message
					.edit(containerMessage(container({ category: "music", parts: [text(`-# ${copy.stopped}`)] })))
					.catch(() => undefined);
				return;
			}
			if (snapshot.playbackId !== session.playbackId && snapshot.current !== null) {
				session.playbackId = snapshot.playbackId;
				session.lastLineIndex = -2;
				void loadLyricsFor(engine, snapshot)
					.then((nextLyrics) => {
						if (session.stopped || snapshot.playbackId !== session.playbackId) return;
						session.lines = nextLyrics.lines;
						session.plain = nextLyrics.plain;
						session.lastLineIndex = -2;
						void tickSession(client, engine, session, true);
					})
					.catch(() => undefined);
				return;
			}
			if (snapshot.current !== null) {
				void tickSession(client, engine, session, snapshot.paused !== session.lastPaused);
			}
		}),
	};

	sessions.set(guildId, session);
	return true;
}

const editingSessions = new WeakSet<LiveSession>();

async function tickSession(
	_client: TestifyClient,
	engine: MusicEngine,
	session: LiveSession,
	force: boolean,
): Promise<void> {
	if (session.stopped || editingSessions.has(session)) return;
	const snapshot = engine.snapshot(session.guildId);
	if (snapshot.current === null) return;
	const idx = activeLyricIndex(session.lines, estimatePositionMs(snapshot));
	const pausedChanged = snapshot.paused !== session.lastPaused;
	if (!force && idx === session.lastLineIndex && !pausedChanged) return;
	if (!force && Date.now() - session.lastEditAt < MIN_EDIT_INTERVAL_MS) return;

	session.lastLineIndex = idx;
	session.lastPaused = snapshot.paused;
	session.lastEditAt = Date.now();
	editingSessions.add(session);
	try {
		await session.message.edit(renderLiveLyrics(snapshot, session.lines, session.plain, session.language));
	} catch {
		stopLiveLyrics(session.guildId);
	} finally {
		editingSessions.delete(session);
	}
}
