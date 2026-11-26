import { type VoiceBasedChannel, type VoiceState } from "discord.js";
import { type TestifyClient } from "@core/client";

export const MUSIC_EMPTY_LEAVE_MS = 300_000;
export const MUSIC_EARLY_REQUESTER_LEAVE_MS = 50_000;

interface PlaybackStamp {
	playbackId: string;
	startedAt: number;
}

const emptyTimers = new Map<string, ReturnType<typeof setTimeout>>();
const playbackStamps = new Map<string, PlaybackStamp>();

function clearEmptyTimer(guildId: string): void {
	const timer = emptyTimers.get(guildId);
	if (timer !== undefined) {
		clearTimeout(timer);
		emptyTimers.delete(guildId);
	}
}

function nonBotListenerCount(channel: VoiceBasedChannel | null | undefined): number {
	if (!channel) return 0;
	let count = 0;
	for (const member of channel.members.values()) {
		if (!member.user.bot) count += 1;
	}
	return count;
}

function isEarlyRequesterLeave(
	guildId: string,
	memberId: string,
	requesterId: string | undefined,
	playbackId: string | undefined,
	elapsedMs: number,
	now: number,
): boolean {
	if (requesterId === undefined || requesterId !== memberId) return false;
	const stamp = playbackId !== undefined ? playbackStamps.get(guildId) : undefined;
	if (stamp !== undefined && stamp.playbackId === playbackId) {
		return now - stamp.startedAt < MUSIC_EARLY_REQUESTER_LEAVE_MS;
	}
	return elapsedMs < MUSIC_EARLY_REQUESTER_LEAVE_MS;
}

/** Tracks when each track starts so <50s requester departures are detected accurately. */
export function attachMusicVoiceLeaveTracker(client: TestifyClient): () => void {
	const engine = client.musicEngine;
	if (engine === null) return () => undefined;

	return engine.subscribe((snapshot) => {
		if (!snapshot.active || snapshot.status === "disconnected") {
			clearEmptyTimer(snapshot.guildId);
			playbackStamps.delete(snapshot.guildId);
			return;
		}
		if (snapshot.playbackId !== undefined && snapshot.current !== null) {
			const existing = playbackStamps.get(snapshot.guildId);
			if (existing?.playbackId !== snapshot.playbackId) {
				playbackStamps.set(snapshot.guildId, { playbackId: snapshot.playbackId, startedAt: Date.now() });
			}
		}
	});
}

/**
 * Handles voice channel departures/joins for active music sessions:
 * - Keeps playing if the requester leaves while other non-bot listeners remain.
 * - Leaves immediately if the requester leaves within 50s with no other listeners.
 * - Waits 5 minutes before leaving when a voice channel becomes empty.
 */
export async function handleMusicVoiceState(
	client: TestifyClient,
	before: VoiceState,
	after: VoiceState,
	now: number = Date.now(),
): Promise<void> {
	const engine = client.musicEngine;
	if (engine === null) return;

	const guildId = before.guild.id;
	const botId = client.user?.id;
	if (botId !== undefined && before.id === botId) {
		if (before.channelId !== null && after.channelId === null) {
			clearEmptyTimer(guildId);
		}
		return;
	}

	if (before.member?.user.bot === true || after.member?.user.bot === true) return;
	if (before.channelId === after.channelId) return;

	const snapshot = engine.snapshot(guildId);
	const voiceChannelId = snapshot.voiceChannelId;
	if (voiceChannelId === null || snapshot.status === "disconnected") {
		clearEmptyTimer(guildId);
		return;
	}

	// Someone non-bot joined the bot's voice channel: cancel any pending leave timer.
	if (after.channelId === voiceChannelId) {
		clearEmptyTimer(guildId);
		return;
	}

	// Only care about departures from the bot's active voice channel.
	if (before.channelId !== voiceChannelId) return;

	const channel = before.guild.channels.cache.get(voiceChannelId);
	const voiceChannel = channel?.isVoiceBased() === true ? channel : before.channel;
	const listeners = nonBotListenerCount(voiceChannel);

	if (listeners > 0) {
		clearEmptyTimer(guildId);
		return;
	}

	const memberId = before.id;
	if (
		snapshot.current !== null &&
		isEarlyRequesterLeave(
			guildId,
			memberId,
			snapshot.current.requester,
			snapshot.playbackId,
			snapshot.current.elapsed,
			now,
		)
	) {
		clearEmptyTimer(guildId);
		await engine.stop(guildId).catch(() => undefined);
		return;
	}

	if (emptyTimers.has(guildId)) return;

	const timer = setTimeout(() => {
		emptyTimers.delete(guildId);
		const latest = engine.snapshot(guildId);
		if (latest.voiceChannelId !== voiceChannelId || latest.status === "disconnected") return;
		const currentChannel = before.guild.channels.cache.get(voiceChannelId);
		const currentListeners = currentChannel?.isVoiceBased() === true ? nonBotListenerCount(currentChannel) : 0;
		if (currentListeners > 0) return;
		void engine.stop(guildId).catch(() => undefined);
	}, MUSIC_EMPTY_LEAVE_MS);
	timer.unref();
	emptyTimers.set(guildId, timer);
}

export function resetMusicVoiceLeaveTimers(): void {
	for (const timer of emptyTimers.values()) clearTimeout(timer);
	emptyTimers.clear();
	playbackStamps.clear();
}
