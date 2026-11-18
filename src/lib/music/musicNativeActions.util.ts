import { type GuildMember } from "discord.js";
import { type TestifyClient } from "@core/client";
import { type CommandInput } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { reply } from "@lib/discord/reply.util";
import { requestedQuery, voiceChannelOf } from "@lib/music/musicActions.util";
import { type MusicEngine } from "@lib/music/musicEngine.util";
import { musicLivePanel } from "@lib/music/musicLivePanel.util";
import { readMusicSources, withinSources } from "@lib/music/musicSources.util";
import { type MusicPlayerSnapshot } from "@testify/shared";

const panelWatches = new Map<string, () => void>();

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

export function sameNativeChannel(snapshot: MusicPlayerSnapshot, member: GuildMember): void {
	if (snapshot.voiceChannelId !== null && member.voice.channelId !== snapshot.voiceChannelId) {
		throw new UserFacingError("You need to be in the voice channel I am playing in.");
	}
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
	const query = withinSources(requestedQuery(options.rawQuery), await readMusicSources());
	try {
		return await engine.enqueue({
			guildId: options.guildId,
			voiceChannelId: channel.id,
			textChannelId: options.textChannelId,
			query: query.kind === "url" ? query.url : query.terms,
			...(query.kind === "search" ? { source: query.source === "youtube" ? "youtubemusic" : query.source } : {}),
			requesterId: options.requesterId,
			next: options.next,
		});
	} catch (error) {
		if (error instanceof Error && error.message === "music_no_results") {
			throw new UserFacingError("Nothing turned up for that search.");
		}
		if (error instanceof Error && error.message === "music_other_voice_channel") {
			throw new UserFacingError("You need to be in the voice channel I am playing in.");
		}
		throw error;
	}
}

export async function showNativePanel(
	interaction: CommandInput,
	snapshot: MusicPlayerSnapshot,
	note?: string,
	page = 0,
): Promise<void> {
	const language = readerLanguage(interaction);
	await reply(interaction, musicLivePanel(snapshot, interaction.user.id, page, note, language));
	const channel = interaction.channel;
	if (channel === null || !("messages" in channel)) return;
	try {
		const message = await interaction.fetchReply();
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
					await channel.messages.edit(message.id, musicLivePanel(next, interaction.user.id, page, undefined, language));
				}
			} catch {
				unsubscribe();
				if (panelWatches.get(snapshot.guildId) === unsubscribe) panelWatches.delete(snapshot.guildId);
			} finally {
				writing = false;
			}
		};
		const unsubscribe = requireMusicEngine(interaction.client as TestifyClient).subscribe((next) => {
			if (next.guildId !== snapshot.guildId || next.revision <= latest) return;
			latest = next.revision;
			queued = next;
			void drain();
		});
		panelWatches.set(snapshot.guildId, unsubscribe);
	} catch {
		// A missing or deleted reply remains a valid one-time panel.
	}
}
