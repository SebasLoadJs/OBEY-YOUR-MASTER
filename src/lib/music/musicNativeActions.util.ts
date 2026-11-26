import { AttachmentBuilder, type GuildMember, type VoiceBasedChannel } from "discord.js";
import { FeatureUnavailableError, NoEligibleNodeError, PlayerOperationCancelledError } from "nyxlink";
import { emojiText } from "@config/emojis";
import { type BotLanguage } from "@config/languages";
import { type TestifyClient } from "@core/client";
import { type CommandInput } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { fetchPicture } from "@lib/canvas/canvas.util";
import { renderMusicTemplate } from "@lib/canvas/templates.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { reply } from "@lib/discord/reply.util";
import { truncate } from "@lib/format/format.util";
import { type Query } from "@lib/music/music.types";
import { type MusicEngine } from "@lib/music/musicEngine.util";
import { musicLivePanel } from "@lib/music/musicLivePanel.util";
import { resolveQuery } from "@lib/music/musicQuery.util";
import { readMusicSources, withinSources } from "@lib/music/musicSources.util";
import { type MusicPlayerSnapshot } from "@testify/shared";

const panelWatches = new Map<string, () => void>();
const canvasCache = new Map<string, Buffer>();
const guildPanelNotes = new Map<string, { text: string; expiresAt: number }>();

/** Stores a short-lived playback feedback note so asynchronous panel updates preserve it. */
export function setGuildPanelNote(guildId: string, note: string, ttlMs = 15_000): void {
	guildPanelNotes.set(guildId, { text: note, expiresAt: Date.now() + ttlMs });
}

function activeGuildPanelNote(guildId: string): string | undefined {
	const entry = guildPanelNotes.get(guildId);
	if (entry === undefined) return undefined;
	if (entry.expiresAt <= Date.now()) {
		guildPanelNotes.delete(guildId);
		return undefined;
	}
	return entry.text;
}

/** Formats a user-facing notice naming what track or batch was played or added to the queue. */
export function describeEnqueuedNotice(
	before: Pick<MusicPlayerSnapshot, "active" | "current" | "queueTotal"> | null,
	after: MusicPlayerSnapshot,
	language: BotLanguage,
	options?: { next?: boolean; fallbackTrack?: { title: string; author: string } },
): string {
	const es = language === "es";
	const wasPlaying = before !== null && before.active && before.current !== null;
	const beforeQueue = before?.queueTotal ?? 0;
	const addedCount = Math.max(1, after.queueTotal - beforeQueue + (wasPlaying ? 0 : after.current !== null ? 1 : 0));
	const picked = !wasPlaying
		? (after.current ?? options?.fallbackTrack ?? null)
		: options?.next === true
			? (after.queue.at(0) ?? options.fallbackTrack ?? after.current)
			: (options?.fallbackTrack ?? after.queue.at(-1) ?? after.current);
	const author = picked !== null && picked.author.trim() !== "" ? ` — ${truncate(picked.author, 40)}` : "";
	const label = picked !== null ? `**${truncate(picked.title, 60)}**${author}` : "";

	if (addedCount > 1) {
		return es
			? `${emojiText("queue")} Añadidas **${String(addedCount)}** canciones a la cola${label ? ` (empezando por ${label})` : ""}.`
			: `${emojiText("queue")} Added **${String(addedCount)}** tracks to the queue${label ? ` (starting with ${label})` : ""}.`;
	}
	if (wasPlaying) {
		const pos = options?.next === true ? 1 : Math.max(1, after.queueTotal);
		return es
			? `${emojiText("queue")} Añadido a la cola (#${String(pos)}): ${label}`
			: `${emojiText("queue")} Added to the queue (#${String(pos)}): ${label}`;
	}
	return es ? `${emojiText("playing")} Reproduciendo ahora: ${label}` : `${emojiText("playing")} Playing now: ${label}`;
}

function requesterName(raw: string | undefined, client?: TestifyClient): string {
	const value = raw?.trim() ?? "";
	if (!value) return "OBEY";
	if (/^\d{17,20}$/.test(value)) {
		return client?.users.cache.get(value)?.displayName ?? client?.users.cache.get(value)?.username ?? "OBEY";
	}
	return value;
}

async function renderPanelCard(snapshot: MusicPlayerSnapshot, client?: TestifyClient): Promise<Buffer | null> {
	const current = snapshot.current;
	if (current === null) return null;
	const cacheKey = `${snapshot.playbackId ?? current.uri ?? current.title}:${String(snapshot.queueTotal)}`;
	const hit = canvasCache.get(cacheKey);
	if (hit !== undefined) return hit;

	const artwork = current.artworkUrl ? await fetchPicture(current.artworkUrl, 2_000).catch(() => null) : null;
	const card = await renderMusicTemplate({
		title: current.title,
		author: current.author,
		requester: requesterName(current.requester, client),
		sourceName: current.sourceName,
		queueTotal: snapshot.queueTotal,
		artwork,
	}).catch(() => null);
	if (card === null) return null;
	if (canvasCache.size >= 30) {
		const oldest = canvasCache.keys().next().value;
		if (oldest !== undefined) canvasCache.delete(oldest);
	}
	canvasCache.set(cacheKey, card);
	return card;
}

/** Builds the live panel payload together with the Canvas card when available. */
export async function buildLivePanelPayload(
	snapshot: MusicPlayerSnapshot,
	userId: string,
	page = 0,
	note?: string,
	language: BotLanguage = "en",
	client?: TestifyClient,
): Promise<ContainerMessage & { files: AttachmentBuilder[] }> {
	const card = await renderPanelCard(snapshot, client);
	const panel = musicLivePanel(snapshot, userId, page, note, language, card !== null);
	const files = card === null ? [] : [new AttachmentBuilder(card, { name: "now-playing.jpg" })];
	return { ...panel, files };
}

export function requireMusicEngine(client: TestifyClient): MusicEngine {
	if (client.musicEngine === null) {
		throw new UserFacingError("Music has no audio node configured. Ask the bot owner to set MUSIC_NODES_JSON.");
	}
	return client.musicEngine;
}

export function requireMusicPlayer(client: TestifyClient, guildId: string): MusicPlayerSnapshot {
	const snapshot = requireMusicEngine(client).snapshot(guildId);
	if (snapshot.voiceChannelId === null || snapshot.status === "disconnected") {
		throw new UserFacingError("Nothing is playing. Use `/play` to start something.");
	}
	return snapshot;
}

/** Native NyxLink query parser supporting direct links and search prefixes (Spotify, Apple Music, Deezer, YouTube, SoundCloud). */
export function parseNativeQuery(raw: string): Query {
	const query = resolveQuery(raw);
	if (query === null) throw new UserFacingError("Say what to play — a link, or a few words to search for.");
	return query;
}

/** The voice channel the person is in, or advice on what to do about not being in one. */
export function voiceChannelOf(member: GuildMember): VoiceBasedChannel {
	const channel = member.voice.channel;
	if (channel === null) throw new UserFacingError("Join a voice channel first, then try again.");

	return channel;
}

export function sameNativeChannel(snapshot: MusicPlayerSnapshot, member: GuildMember): void {
	if (snapshot.voiceChannelId !== null && member.voice.channelId !== snapshot.voiceChannelId) {
		throw new UserFacingError("You need to be in the voice channel I am playing in.");
	}
}

const ENGINE_USER_ERRORS: Record<string, string> = {
	music_no_player: "Nothing is playing. Use `/play` to start something.",
	music_not_playing: "Nothing is playing right now.",
	music_no_previous_track: "There is no previous track to go back to.",
	music_skip_failed: "Could not skip to the next track.",
	music_replay_failed: "Could not restart the current track.",
	music_already_paused: "Playback is already paused.",
	music_not_paused: "Playback is not paused.",
	music_other_voice_channel: "You need to be in the voice channel I am playing in.",
	music_no_results: "Nothing turned up for that search.",
	music_no_matches: "Nothing turned up for that search.",
	music_mix_unavailable: "Audio mix layers are not supported by the active audio node.",
	music_position_invalid: "That queue position is not valid.",
};

/** Maps internal MusicEngine state error codes and typed NyxLink errors into UserFacingError. */
export function throwMusicEngineError(error: unknown): never {
	if (error instanceof UserFacingError) throw error;
	if (error instanceof FeatureUnavailableError) {
		throw new UserFacingError("This audio feature is not supported by the active audio node.");
	}
	if (error instanceof NoEligibleNodeError) {
		throw new UserFacingError("No healthy audio node is available right now. Please try again shortly.");
	}
	if (error instanceof PlayerOperationCancelledError) {
		throw new UserFacingError("That playback action was superseded by a newer request.");
	}
	if (error instanceof Error) {
		const mapped = ENGINE_USER_ERRORS[error.message];
		if (mapped !== undefined) throw new UserFacingError(mapped);
		if (error.message.includes("Voice connection timed out") || error.message.includes("VOICE_CONNECT_FAILED")) {
			throw new UserFacingError(
				"Could not connect to your voice channel. Please verify channel permissions and try again.",
			);
		}
	}
	throw error;
}

export async function enqueueNative(
	client: TestifyClient,
	options: {
		guildId: string;
		member: GuildMember;
		textChannelId: string | null;
		rawQuery: string;
		requesterId: string;
		next: boolean;
	},
): Promise<MusicPlayerSnapshot> {
	const engine = requireMusicEngine(client);
	const channel = voiceChannelOf(options.member);
	const existing = engine.snapshot(options.guildId);
	if (existing.voiceChannelId !== null && existing.status !== "disconnected") {
		sameNativeChannel(existing, options.member);
	}
	const query = withinSources(parseNativeQuery(options.rawQuery), await readMusicSources());
	const searchSource =
		query.kind === "search"
			? (query.nyxSource ??
				(query.source === "youtube" ? "youtubemusic" : query.source === "soundcloud" ? "soundcloud" : undefined))
			: undefined;
	try {
		return await engine.enqueue({
			guildId: options.guildId,
			voiceChannelId: channel.id,
			textChannelId: options.textChannelId,
			query: query.kind === "url" ? query.url : query.terms,
			...(searchSource === undefined ? {} : { source: searchSource }),
			requesterId: options.requesterId,
			next: options.next,
		});
	} catch (error) {
		throwMusicEngineError(error);
	}
}

/** Watches a posted panel message so live playback updates refresh it automatically. */
export function attachPanelWatch(
	client: TestifyClient,
	channelId: string,
	messageId: string,
	messages: { edit(id: string, payload: Awaited<ReturnType<typeof buildLivePanelPayload>>): Promise<unknown> },
	snapshot: MusicPlayerSnapshot,
	userId: string,
	language: BotLanguage,
	page = 0,
): void {
	panelWatches.get(snapshot.guildId)?.();
	let latest = snapshot.revision;
	let queued: MusicPlayerSnapshot | null = null;
	let writing = false;
	const drain = async (): Promise<void> => {
		if (writing) return;
		writing = true;
		try {
			while (queued !== null) {
				const next = queued;
				queued = null;
				const payload = await buildLivePanelPayload(
					next,
					userId,
					page,
					activeGuildPanelNote(next.guildId),
					language,
					client,
				);
				await messages.edit(messageId, payload);
			}
		} catch {
			unsubscribe();
			if (panelWatches.get(snapshot.guildId) === unsubscribe) panelWatches.delete(snapshot.guildId);
		} finally {
			writing = false;
		}
	};
	const unsubscribe = requireMusicEngine(client).subscribe((next) => {
		if (next.guildId !== snapshot.guildId || next.revision <= latest) return;
		latest = next.revision;
		queued = next;
		void drain();
	});
	void channelId;
	panelWatches.set(snapshot.guildId, unsubscribe);
}

export async function showNativePanel(
	interaction: CommandInput,
	snapshot: MusicPlayerSnapshot,
	note?: string,
	page = 0,
): Promise<void> {
	const client = interaction.client as TestifyClient;
	const language = readerLanguage(interaction);
	if (note !== undefined) setGuildPanelNote(snapshot.guildId, note);
	await reply(interaction, await buildLivePanelPayload(snapshot, interaction.user.id, page, note, language, client));
	const channel = interaction.channel;
	if (channel === null || !("messages" in channel)) return;
	try {
		const message = await interaction.fetchReply();
		attachPanelWatch(client, channel.id, message.id, channel.messages, snapshot, interaction.user.id, language, page);
	} catch {
		// A missing or deleted reply remains a valid one-time panel.
	}
}
