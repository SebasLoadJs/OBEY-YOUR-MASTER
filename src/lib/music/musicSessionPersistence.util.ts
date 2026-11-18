import { type Logger } from "pino";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { recordMusicPlay } from "@database/repositories/musicLibraryRepository";
import {
	clearMusicSession,
	findRecoverableMusicSessions,
	saveMusicSession,
} from "@database/repositories/musicRepository";
import { type MusicEngine } from "@lib/music/musicEngine.util";

/** Persists active NyxLink sessions on state transitions and clears ended ones. */
export function attachMusicSessionPersistence(engine: MusicEngine, logger: Logger): () => void {
	const pending = new Map<string, Promise<void>>();
	const recordedPlaybacks = new Map<string, string>();

	return engine.subscribe((snapshot) => {
		if (
			snapshot.status === "playing" &&
			snapshot.playbackId !== undefined &&
			snapshot.current !== null &&
			recordedPlaybacks.get(snapshot.guildId) !== snapshot.playbackId
		) {
			recordedPlaybacks.set(snapshot.guildId, snapshot.playbackId);
			const track = snapshot.current;
			void recordMusicPlay(snapshot.guildId, {
				trackId: track.uri ?? track.title,
				uri: track.uri ?? "",
				title: track.title,
				author: track.author,
				artworkUrl: track.artworkUrl,
				length: track.length,
				sourceName: track.sourceName,
				...(track.requester ? { requester: track.requester } : {}),
			}).catch((error: unknown) => {
				logger.warn({ err: toError(error), guildId: snapshot.guildId }, "[MUSIC] Failed to record history.");
			});
		}

		const previous = pending.get(snapshot.guildId) ?? Promise.resolve();
		const next = previous
			.catch(() => undefined)
			.then(async () => {
				const serialized = engine.serializeSession(snapshot.guildId);
				if (serialized !== null) {
					await saveMusicSession(snapshot.guildId, serialized);
					return;
				}
				if (snapshot.status === "idle" || snapshot.status === "disconnected") {
					await clearMusicSession(snapshot.guildId);
				}
			})
			.catch((error: unknown) => {
				logger.warn({ err: toError(error), guildId: snapshot.guildId }, "[MUSIC] Failed to persist session.");
			});

		pending.set(snapshot.guildId, next);
		void next.then(() => {
			if (pending.get(snapshot.guildId) === next) pending.delete(snapshot.guildId);
		});
	});
}

/** Saves all currently active music sessions (e.g. before graceful shutdown). */
export async function flushMusicSessions(engine: MusicEngine, logger: Logger): Promise<void> {
	const guildIds = engine.activeGuildIds();
	await Promise.all(
		guildIds.map(async (guildId) => {
			const serialized = engine.serializeSession(guildId);
			if (serialized === null) return;
			try {
				await saveMusicSession(guildId, serialized);
			} catch (error) {
				logger.warn({ err: toError(error), guildId }, "[MUSIC] Failed to flush active session.");
			}
		}),
	);
}

/** Restores persisted NyxLink sessions whose voice channels still exist after startup. */
export async function recoverMusicSessions(engine: MusicEngine, client: TestifyClient): Promise<number> {
	const records = await findRecoverableMusicSessions();
	let recovered = 0;

	for (const record of records) {
		if (!record.voiceChannelId) {
			await clearMusicSession(record.guildId).catch(() => undefined);
			continue;
		}
		const guild = client.guilds.cache.get(record.guildId);
		const channel = guild?.channels.cache.get(record.voiceChannelId);
		if (!channel?.isVoiceBased()) {
			await clearMusicSession(record.guildId).catch(() => undefined);
			continue;
		}
		const result = await engine.restore(record);
		if (result !== null) {
			recovered += 1;
		} else {
			await clearMusicSession(record.guildId).catch(() => undefined);
		}
	}

	if (recovered > 0) {
		client.logger.info({ recovered }, "[MUSIC] Recovered persisted music sessions.");
	}
	return recovered;
}
