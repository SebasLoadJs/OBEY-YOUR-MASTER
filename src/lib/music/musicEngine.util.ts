import { randomUUID } from "node:crypto";
import { type Manager, type Player, Track } from "nyxlink";
import { type MusicSessionRecord } from "@database/models/musicSession.schema";
import { type MusicPlaybackState, type MusicPlayerSnapshot, type MusicPlayerTrack } from "@testify/shared";

interface EngineState {
	sessionId: string;
	revision: number;
	status: MusicPlaybackState;
	playbackId: string | undefined;
	updatedAt: number;
	error: string | null;
	voiceChannelId: string | null;
	textChannelId: string | null;
}

export interface MusicRequest {
	guildId: string;
	voiceChannelId: string;
	textChannelId: string | null;
	query: string;
	source?: string;
	requesterId: string;
	next?: boolean;
}

type Listener = (snapshot: MusicPlayerSnapshot) => void;

function playerTrack(track: Track, elapsed = 0): MusicPlayerTrack {
	const requester: unknown = track.requester;
	return {
		title: track.title,
		author: track.author,
		uri: track.uri,
		artworkUrl: track.artworkUrl,
		length: Math.max(0, track.duration),
		elapsed: Math.max(0, Math.min(elapsed, Math.max(0, track.duration))),
		sourceName: track.sourceName,
		...(typeof requester === "string" ? { requester } : {}),
	};
}

function playableTracks(result: unknown, requesterId: string): Track[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks)) {
		throw new Error("music_search_failed");
	}
	const rows: Track[] = [];
	for (const raw of result.tracks.slice(0, 500) as unknown[]) {
		if (raw instanceof Track) {
			rows.push(raw);
			continue;
		}
		if (typeof raw !== "object" || raw === null || !("encoded" in raw) || typeof raw.encoded !== "string") continue;
		try {
			rows.push(new Track(raw, requesterId));
		} catch {
			// One malformed playlist entry must not discard the playable tracks.
		}
	}
	if (rows.length === 0) throw new Error("music_no_results");
	return rows;
}

function serializedTrack(track: Track): Record<string, unknown> {
	const json = track.toJSON() as unknown as Record<string, unknown>;
	return {
		...json,
		...(typeof track.requester === "string" ? { requester: track.requester } : {}),
	};
}

function hydrateTrack(raw: unknown): Track | null {
	if (raw instanceof Track) return raw;
	if (typeof raw !== "object" || raw === null || !("encoded" in raw) || typeof raw.encoded !== "string") return null;
	const requester = "requester" in raw && typeof raw.requester === "string" ? raw.requester : undefined;
	try {
		return new Track(raw, requester);
	} catch {
		return null;
	}
}

/** One native NyxLink queue per guild. Every consumer reads the same snapshot and revision. */
export class MusicEngine {
	readonly #manager: Manager;
	readonly #states = new Map<string, EngineState>();
	readonly #generations = new Map<string, number>();
	readonly #actions = new Map<string, Promise<void>>();
	readonly #listeners = new Set<Listener>();

	constructor(manager: Manager) {
		this.#manager = manager;
		manager.on("trackStart", (player) => {
			const state = this.#state(player.guildId);
			state.status = "playing";
			state.playbackId = randomUUID();
			state.error = null;
			this.#publish(player.guildId);
		});
		manager.on("queueEnd", (player) => {
			const state = this.#state(player.guildId);
			state.status = "idle";
			state.playbackId = undefined;
			this.#publish(player.guildId);
		});
		manager.on("trackException", (player) => {
			const state = this.#state(player.guildId);
			state.status = "error";
			state.error = "music_track_failed";
			state.playbackId = undefined;
			this.#publish(player.guildId);
		});
		manager.on("trackStuck", (player) => {
			const state = this.#state(player.guildId);
			state.status = "error";
			state.error = "music_track_stuck";
			state.playbackId = undefined;
			this.#publish(player.guildId);
		});
		manager.on("playerPause", (player, paused) => {
			this.#state(player.guildId).status = paused ? "paused" : "playing";
			this.#publish(player.guildId);
		});
		manager.on("playerDisconnected", (player) => {
			this.#state(player.guildId).status = "recovering";
			this.#publish(player.guildId);
		});
		manager.on("playerRecoverySuccess", (player) => {
			this.#state(player.guildId).status = player.paused ? "paused" : "playing";
			this.#publish(player.guildId);
		});
		manager.on("playerRecoveryFailed", (player) => {
			const state = this.#state(player.guildId);
			state.status = "error";
			state.error = "music_recovery_failed";
			this.#publish(player.guildId);
		});
		manager.on("playerDestroyed", (player) => {
			const state = this.#state(player.guildId);
			state.status = "disconnected";
			state.playbackId = undefined;
			this.#publish(player.guildId);
		});
	}

	subscribe(listener: Listener): () => void {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}

	activeGuildIds(): string[] {
		const ids: string[] = [];
		for (const guildId of this.#states.keys()) {
			const player = this.#manager.players.get(guildId);
			if (player !== undefined && !player.destroyed && player.current !== null) ids.push(guildId);
		}
		return ids;
	}

	serializeSession(guildId: string): Partial<Omit<MusicSessionRecord, "guildId" | "createdAt" | "updatedAt">> | null {
		const player = this.#manager.players.get(guildId);
		if (player === undefined || player.destroyed || player.current === null) return null;
		const state = this.#state(guildId);
		return {
			sessionId: state.sessionId,
			revision: state.revision,
			...(player.voiceChannelId ? { voiceChannelId: player.voiceChannelId } : {}),
			...(player.textChannelId ? { textChannelId: player.textChannelId } : {}),
			currentTrack: serializedTrack(player.current),
			queue: player.queue.all.slice(0, 100).map((track) => serializedTrack(track)),
			position: Math.max(0, player.lastPosition),
			paused: player.paused,
			volume: player.volume,
			loop: player.loop === "off" ? "none" : player.loop,
		};
	}

	async restore(record: MusicSessionRecord): Promise<MusicPlayerSnapshot | null> {
		if (!record.voiceChannelId) return null;
		const current = hydrateTrack(record.currentTrack);
		if (current === null) return null;
		const queue = (Array.isArray(record.queue) ? record.queue : [])
			.map((raw) => hydrateTrack(raw))
			.filter((track): track is Track => track !== null);

		return this.#run(record.guildId, async () => {
			const existing = this.#manager.players.get(record.guildId);
			if (existing !== undefined && !existing.destroyed) return this.snapshot(record.guildId);

			const state = this.#state(record.guildId);
			state.sessionId = record.sessionId ?? state.sessionId;
			state.revision = record.revision;
			state.status = "recovering";
			state.voiceChannelId = record.voiceChannelId ?? null;
			state.textChannelId = record.textChannelId ?? null;
			this.#publish(record.guildId);

			const player = this.#manager.players.create({
				guildId: record.guildId,
				voiceChannelId: record.voiceChannelId!,
				...(record.textChannelId ? { textChannelId: record.textChannelId } : {}),
				selfDeaf: true,
				autoPlay: false,
			});

			try {
				if (!player.connected) await player.connect({ selfDeaf: true });
				if (record.volume !== 100) await player.setVolumeAsync(Math.max(0, Math.min(200, record.volume)));
				player.setLoop(record.loop === "none" ? "off" : record.loop);
				player.queue.add([current, ...queue]);
				if (!(await player.play())) throw new Error("music_playback_failed");
				if (record.position > 0 && current.isSeekable) {
					await player.seek(Math.min(record.position, Math.max(0, current.duration))).catch(() => undefined);
				}
				if (record.paused === true) {
					await player.pause();
					state.status = "paused";
				} else {
					state.status = "playing";
				}
				this.#publish(record.guildId);
				return this.snapshot(record.guildId);
			} catch {
				await player.destroy("Music session recovery failed").catch(() => undefined);
				state.status = "disconnected";
				state.playbackId = undefined;
				this.#publish(record.guildId);
				return null;
			}
		});
	}

	snapshot(guildId: string): MusicPlayerSnapshot {
		const state = this.#state(guildId);
		const player = this.#manager.players.get(guildId);
		const current = player?.current ?? null;
		const queue = player?.queue.all ?? [];
		return {
			guildId,
			sessionId: state.sessionId,
			revision: state.revision,
			status: state.status,
			active: current !== null && (state.status === "playing" || state.status === "paused"),
			updatedAt: state.updatedAt,
			voiceChannelId: player?.voiceChannelId ?? state.voiceChannelId,
			textChannelId: player?.textChannelId ?? state.textChannelId,
			current: current === null ? null : playerTrack(current, player?.lastPosition ?? 0),
			queue: queue.slice(0, 50).map((track) => playerTrack(track)),
			queueTotal: queue.length,
			paused: player?.paused ?? false,
			volume: player?.volume ?? 100,
			loop: player?.loop === "off" || player === undefined ? "none" : player.loop,
			...(state.playbackId === undefined ? {} : { playbackId: state.playbackId }),
			...(current === null ? {} : { playbackRate: 1, clockRunning: state.status === "playing" }),
			...(state.error === null ? {} : { error: state.error }),
		};
	}

	async enqueue(request: MusicRequest): Promise<MusicPlayerSnapshot> {
		const query = request.query.trim();
		if (query.length === 0 || query.length > 500) throw new Error("music_invalid_query");
		const generation = this.#generation(request.guildId);
		const found: unknown = await this.#manager.search({
			query,
			requester: request.requesterId,
			...(request.source === undefined ? {} : { source: request.source }),
		});
		const tracks = playableTracks(found, request.requesterId);
		return this.#run(request.guildId, async () => {
			if (generation !== this.#generation(request.guildId)) throw new Error("music_request_cancelled");
			const state = this.#state(request.guildId);
			let player = this.#manager.players.get(request.guildId);
			if (player !== undefined && player.voiceChannelId !== request.voiceChannelId)
				throw new Error("music_other_voice_channel");
			if (player === undefined) {
				state.status = "connecting";
				state.voiceChannelId = request.voiceChannelId;
				state.textChannelId = request.textChannelId;
				this.#publish(request.guildId);
				player = this.#manager.players.create({
					guildId: request.guildId,
					voiceChannelId: request.voiceChannelId,
					...(request.textChannelId === null ? {} : { textChannelId: request.textChannelId }),
					selfDeaf: true,
					autoPlay: false,
				});
			}
			let phase: "connect" | "play" = "connect";
			try {
				if (!player.connected) await player.connect({ selfDeaf: true });
				if (generation !== this.#generation(request.guildId)) throw new Error("music_request_cancelled");
				phase = "play";
				if (request.textChannelId !== null) player.setTextChannelId(request.textChannelId);
				if (request.next) player.queue.insert(0, tracks);
				else player.queue.add(tracks);
				state.status = player.current === null ? "loading" : player.paused ? "paused" : "playing";
				this.#publish(request.guildId);
				if (player.current === null && !(await player.play())) throw new Error("music_playback_failed");
				return this.snapshot(request.guildId);
			} catch (error) {
				await player.destroy("Music request failed").catch(() => undefined);
				state.status = error instanceof Error && error.message === "music_request_cancelled" ? "disconnected" : "error";
				state.error = state.status === "error" ? `music_${phase}_failed` : null;
				state.playbackId = undefined;
				this.#publish(request.guildId);
				throw error;
			}
		});
	}

	async stop(guildId: string): Promise<MusicPlayerSnapshot> {
		this.#generations.set(guildId, this.#generation(guildId) + 1);
		return this.#run(guildId, async () => {
			const state = this.#state(guildId);
			state.status = "stopping";
			this.#publish(guildId);
			await this.#manager.players.get(guildId)?.destroy("Stopped by a listener");
			state.status = "disconnected";
			state.playbackId = undefined;
			state.error = null;
			state.voiceChannelId = null;
			state.textChannelId = null;
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async pause(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (player.paused) throw new Error("music_already_paused");
			await player.pause();
			this.#state(guildId).status = "paused";
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async resume(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!player.paused) throw new Error("music_not_paused");
			await player.resume();
			this.#state(guildId).status = "playing";
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async skip(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!(await player.skip())) throw new Error("music_skip_failed");
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async previous(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!(await player.back())) throw new Error("music_no_previous_track");
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async loop(guildId: string, mode: "none" | "track" | "queue"): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			player.setLoop(mode === "none" ? "off" : mode);
			this.#publish(guildId);
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async shuffle(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			player.queue.shuffle();
			this.#publish(guildId);
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async clear(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			player.queue.clear();
			this.#publish(guildId);
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async remove(guildId: string, position: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			if (!Number.isSafeInteger(position) || position < 1 || position > player.queue.size) {
				throw new Error("music_queue_invalid");
			}
			player.queue.remove(position - 1);
			this.#publish(guildId);
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async volume(guildId: string, percent: number): Promise<MusicPlayerSnapshot> {
		if (!Number.isSafeInteger(percent) || percent < 0 || percent > 200) throw new Error("music_volume_invalid");
		return this.#run(guildId, async () => {
			const player = this.#player(guildId);
			await player.setVolumeAsync(percent);
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async seek(guildId: string, position: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!Number.isSafeInteger(position) || position < 0 || position > player.current!.duration) {
				throw new Error("music_seek_invalid");
			}
			await player.seek(position);
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	#player(guildId: string): Player {
		const player = this.#manager.players.get(guildId);
		if (player === undefined || player.destroyed) throw new Error("music_no_player");
		return player;
	}

	#playing(guildId: string): Player {
		const player = this.#player(guildId);
		if (player.current === null) throw new Error("music_not_playing");
		return player;
	}

	#state(guildId: string): EngineState {
		let state = this.#states.get(guildId);
		if (state === undefined) {
			state = {
				sessionId: randomUUID(),
				revision: 0,
				status: "disconnected",
				playbackId: undefined,
				updatedAt: Date.now(),
				error: null,
				voiceChannelId: null,
				textChannelId: null,
			};
			this.#states.set(guildId, state);
		}
		return state;
	}

	#generation(guildId: string): number {
		return this.#generations.get(guildId) ?? 0;
	}

	#publish(guildId: string): void {
		const state = this.#state(guildId);
		state.revision += 1;
		state.updatedAt = Date.now();
		const snapshot = this.snapshot(guildId);
		for (const listener of this.#listeners) {
			try {
				listener(snapshot);
			} catch {
				// A dashboard subscriber must not interrupt audio or another subscriber.
			}
		}
	}

	#run<T>(guildId: string, action: () => Promise<T>): Promise<T> {
		const previous = this.#actions.get(guildId) ?? Promise.resolve();
		const running = previous.catch(() => undefined).then(action);
		const tail = running.then(
			() => undefined,
			() => undefined,
		);
		this.#actions.set(guildId, tail);
		void tail.then(() => {
			if (this.#actions.get(guildId) === tail) this.#actions.delete(guildId);
		});
		return running;
	}
}
