import { randomUUID } from "node:crypto";
import { type Manager, type Player, Track } from "nyxlink";
import { type MusicSessionRecord } from "@database/models/musicSession.schema";
import { readMusicSettings } from "@lib/music/musicSettings.util";
import {
	extractYouTubeVideoId,
	fetchSponsorSegments,
	findActiveSponsorSegment,
	type SponsorSegment,
} from "@lib/music/sponsorBlock.util";
import { type MusicPlaybackState, type MusicPlayerSnapshot, type MusicPlayerTrack } from "@testify/shared";

interface EngineState {
	sessionId: string;
	revision: number;
	status: MusicPlaybackState;
	playbackId: string | undefined;
	updatedAt: number;
	positionMs: number;
	positionAt: number;
	lastTrack: { title: string; author: string; uri: string | null; requester?: string } | null;
	historyKeys: string[];
	autoplayBusy: boolean;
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

export const MUSIC_FILTER_PRESETS = [
	"clear",
	"8d",
	"nightcore",
	"vaporwave",
	"daycore",
	"double-time",
	"karaoke",
	"soft",
	"pop",
	"treblebass",
	"bassboost-low",
	"bassboost-medium",
	"bassboost-high",
	"echo",
	"chorus",
	"compressor",
	"highpass",
	"phaser",
	"spatial",
] as const;

export type MusicFilterPreset = (typeof MUSIC_FILTER_PRESETS)[number];

function activeFilters(player: Player | undefined): string[] {
	const filters = player?.filters as { active?: Iterable<string> } | undefined;
	return filters?.active === undefined ? [] : [...filters.active];
}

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

const VERSION_MARKERS = [
	/\bcover\b/i,
	/\bkaraoke\b/i,
	/\bremix(?:ed)?\b/i,
	/\bnightcore\b/i,
	/\b(?:sped|speed)[ -]?up\b/i,
	/\bslowed\b/i,
	/\breverb\b/i,
	/\b(?:live|en vivo|concert)\b/i,
	/\b(?:8d|bass boosted)\b/i,
];

function isYouTubeShortTrack(track: Track): boolean {
	const uri = track.uri ?? "";
	const source = track.sourceName.toLowerCase();
	const isYoutube = /youtube\.com|youtu\.be/i.test(uri) || /^(?:youtube|ytmusic|youtubemusic)$/.test(source);
	if (!isYoutube) return false;
	if (/\/shorts(?:\/|$)/i.test(uri) || /(?:^|\s)#shorts?\b/i.test(track.title)) return true;
	const plugin = track.pluginInfo as { isShort?: unknown; isShorts?: unknown } | undefined;
	return plugin?.isShort === true || plugin?.isShorts === true;
}

function isYouTubeChannelTrack(track: Track): boolean {
	if (!track.uri) return false;
	try {
		const parsed = new URL(track.uri);
		return (
			/(?:youtube\.com|youtu\.be)$/i.test(parsed.hostname) && /^\/(?:channel\/|user\/|c\/|@)/i.test(parsed.pathname)
		);
	} catch {
		return false;
	}
}

function hasUnrequestedVersion(candidateTitle: string, seedTitle: string): boolean {
	return VERSION_MARKERS.some((marker) => marker.test(candidateTitle) && !marker.test(seedTitle));
}

function youtubeIdOf(uri: string | null, identifier?: string): string | null {
	if (uri) {
		try {
			const parsed = new URL(uri);
			if (/^(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)$/i.test(parsed.hostname)) {
				const id = parsed.hostname === "youtu.be" ? parsed.pathname.slice(1) : parsed.searchParams.get("v");
				if (id !== null && /^[\w-]{11}$/.test(id)) return id;
			}
		} catch {
			// Fall back to identifier check when URI is missing or opaque.
		}
	}
	if (identifier !== undefined && /^[\w-]{11}$/.test(identifier) && (!uri || /youtube|youtu\.be/i.test(uri))) {
		return identifier;
	}
	return null;
}

function trackHistoryKey(title: string, author: string, uri?: string | null): string {
	const clean = title
		.toLowerCase()
		.replace(/\([^)]*\)|\[[^\]]*\]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
	return clean || (uri ?? `${title}:${author}`).toLowerCase();
}

function cleanSeedAuthor(author: string): string {
	return author
		.replace(/\s+-\s+Topic$/i, "")
		.replace(/VEVO$/i, "")
		.replace(/\bOfficial$/i, "")
		.trim();
}

function cleanSeedTitle(title: string): string {
	return title
		.replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function extractTracks(result: unknown, requesterId: string, maxOverride?: number, filterSearch = false): Track[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks)) {
		return [];
	}
	const isSearch = "loadType" in result && result.loadType === "search";
	const maxTracks = maxOverride ?? (isSearch ? 1 : 500);
	const rows: Track[] = [];
	for (const raw of result.tracks.slice(0, 500) as unknown[]) {
		let built: Track | null = null;
		if (raw instanceof Track) {
			built = raw;
		} else if (typeof raw === "object" && raw !== null && "encoded" in raw && typeof raw.encoded === "string") {
			try {
				built = new Track(raw, requesterId);
			} catch {
				built = null;
			}
		}
		if (built === null) continue;
		if ((filterSearch || isSearch) && (isYouTubeShortTrack(built) || isYouTubeChannelTrack(built))) continue;
		rows.push(built);
		if (rows.length >= maxTracks) break;
	}
	return rows;
}

function playableTracks(result: unknown, requesterId: string): Track[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks)) {
		throw new Error("music_search_failed");
	}
	const rows = extractTracks(result, requesterId);
	if (rows.length === 0) throw new Error("music_no_results");
	return rows;
}

interface DeezerTrackCandidate {
	title?: string;
	artist?: { name?: string };
}

async function fetchDeezerAutoplaySeeds(query: string): Promise<{ title: string; author: string }[]> {
	try {
		const res = await fetch(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=20`, {
			signal: AbortSignal.timeout(2_500),
		});
		if (!res.ok) return [];
		const json: unknown = await res.json();
		if (typeof json !== "object" || json === null || !("data" in json) || !Array.isArray(json.data)) return [];
		const list: { title: string; author: string }[] = [];
		for (const item of json.data as unknown[]) {
			if (typeof item !== "object" || item === null) continue;
			const rec = item as DeezerTrackCandidate;
			if (typeof rec.title === "string" && rec.title.trim()) {
				list.push({ title: rec.title.trim(), author: rec.artist?.name?.trim() ?? "" });
			}
		}
		return list;
	} catch {
		return [];
	}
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
	readonly #sponsorSegments = new Map<string, SponsorSegment[]>();
	readonly #sponsorSeekLock = new Map<string, number>();

	constructor(manager: Manager) {
		this.#manager = manager;
		manager.on("trackStart", (player) => {
			const state = this.#state(player.guildId);
			state.status = "playing";
			state.playbackId = randomUUID();
			state.positionMs = 0;
			state.positionAt = Date.now();
			state.autoplayBusy = false;
			state.error = null;
			this.#sponsorSegments.delete(player.guildId);
			this.#sponsorSeekLock.delete(player.guildId);
			if (player.current !== null) {
				const req = typeof player.current.requester === "string" ? player.current.requester : undefined;
				state.lastTrack = {
					title: player.current.title,
					author: player.current.author,
					uri: player.current.uri,
					...(req !== undefined ? { requester: req } : {}),
				};
				this.#rememberHistory(state, player.current.title, player.current.author, player.current.uri);
				this.#pruneRecommendations(player, state);
			}
			void this.#prepareTrackFeatures(player);
			this.#publish(player.guildId);
		});
		manager.on("playerUpdate", (player, track) => {
			const pos = track?.position ?? player.current?.position;
			if (typeof pos === "number" && Number.isFinite(pos) && pos >= 0) {
				const state = this.#state(player.guildId);
				state.positionMs = pos;
				state.positionAt = Date.now();
				const segments = this.#sponsorSegments.get(player.guildId);
				if (segments && segments.length > 0 && typeof player.seek === "function") {
					const active = findActiveSponsorSegment(segments, pos);
					if (active !== null && this.#sponsorSeekLock.get(player.guildId) !== active.endMs) {
						this.#sponsorSeekLock.set(player.guildId, active.endMs);
						void player.seek(active.endMs).catch(() => undefined);
					}
				}
			}
		});
		manager.on("autoPlayed", (player, track) => {
			const state = this.#state(player.guildId);
			state.status = "playing";
			state.playbackId = randomUUID();
			state.positionMs = 0;
			state.positionAt = Date.now();
			state.autoplayBusy = false;
			state.error = null;
			const req = typeof track.requester === "string" ? track.requester : undefined;
			state.lastTrack = {
				title: track.title,
				author: track.author,
				uri: track.uri,
				...(req !== undefined ? { requester: req } : {}),
			};
			this.#rememberHistory(state, track.title, track.author, track.uri);
			this.#pruneRecommendations(player, state);
			this.#publish(player.guildId);
		});
		manager.on("queueEnd", (player, lastTrack?: Track) => {
			this.#sponsorSegments.delete(player.guildId);
			this.#sponsorSeekLock.delete(player.guildId);
			const state = this.#state(player.guildId);
			if (player.autoPlay && !player.destroyed) {
				void this.#autoplayFallback(player, lastTrack ?? null);
				return;
			}
			state.status = "idle";
			state.playbackId = undefined;
			state.positionMs = 0;
			state.positionAt = Date.now();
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
			const state = this.#state(player.guildId);
			if (paused) {
				state.positionMs = this.#elapsed(state, player);
			}
			state.positionAt = Date.now();
			state.status = paused ? "paused" : "playing";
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
			state.autoplayBusy = false;
			state.positionMs = 0;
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
					const restoredPos = Math.min(record.position, Math.max(0, current.duration));
					await player.seek(restoredPos).catch(() => undefined);
					state.positionMs = restoredPos;
					state.positionAt = Date.now();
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
		const elapsed = this.#elapsed(state, player);
		return {
			guildId,
			sessionId: state.sessionId,
			revision: state.revision,
			status: state.status,
			active: current !== null && (state.status === "playing" || state.status === "paused"),
			updatedAt: Date.now(),
			voiceChannelId: player?.voiceChannelId ?? state.voiceChannelId,
			textChannelId: player?.textChannelId ?? state.textChannelId,
			current: current === null ? null : playerTrack(current, elapsed),
			queue: queue.slice(0, 50).map((track) => playerTrack(track)),
			queueTotal: queue.length,
			paused: player?.paused ?? false,
			volume: player?.volume ?? 100,
			loop: player?.loop === "off" || player === undefined ? "none" : player.loop,
			autoPlay: player?.autoPlay ?? false,
			filters: activeFilters(player),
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
		this.#sponsorSegments.delete(guildId);
		this.#sponsorSeekLock.delete(guildId);
		return this.#run(guildId, async () => {
			const state = this.#state(guildId);
			state.status = "stopping";
			state.autoplayBusy = false;
			this.#publish(guildId);
			await this.#manager.players.get(guildId)?.destroy("Stopped by a listener");
			state.status = "disconnected";
			state.playbackId = undefined;
			state.positionMs = 0;
			state.positionAt = Date.now();
			state.lastTrack = null;
			state.historyKeys = [];
			state.autoplayBusy = false;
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
			const state = this.#state(guildId);
			state.positionMs = this.#elapsed(state, player);
			state.positionAt = Date.now();
			await player.pause();
			state.status = "paused";
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async resume(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!player.paused) throw new Error("music_not_paused");
			await player.resume();
			const state = this.#state(guildId);
			state.positionAt = Date.now();
			state.status = "playing";
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async skip(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!(await player.skip())) {
				if (player.queue.size === 0) {
					await player.stop();
				} else {
					throw new Error("music_skip_failed");
				}
			}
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
			const state = this.#state(guildId);
			state.positionMs = position;
			state.positionAt = Date.now();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async forward(guildId: string, ms: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error("music_seek_invalid");
			const state = this.#state(guildId);
			const currentPos = this.#elapsed(state, player);
			const duration = player.current?.duration ?? 0;
			const target = duration > 0 ? Math.min(duration, currentPos + ms) : currentPos + ms;
			await player.seek(target);
			state.positionMs = target;
			state.positionAt = Date.now();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async rewind(guildId: string, ms: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error("music_seek_invalid");
			const state = this.#state(guildId);
			const currentPos = this.#elapsed(state, player);
			const target = Math.max(0, currentPos - ms);
			await player.seek(target);
			state.positionMs = target;
			state.positionAt = Date.now();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async replay(guildId: string): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			await player.seek(0);
			const state = this.#state(guildId);
			state.positionMs = 0;
			state.positionAt = Date.now();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async jump(guildId: string, position: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#player(guildId);
			if (!Number.isSafeInteger(position) || position < 1 || position > player.queue.size) {
				throw new Error("music_position_invalid");
			}
			await player.skip(position - 1);
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async move(guildId: string, from: number, to: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			if (
				!Number.isSafeInteger(from) ||
				!Number.isSafeInteger(to) ||
				from < 1 ||
				to < 1 ||
				from > player.queue.size ||
				to > player.queue.size
			) {
				throw new Error("music_position_invalid");
			}
			player.queue.move(from - 1, to - 1);
			this.#publish(guildId);
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async autoplay(guildId: string, enabled?: boolean): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, () => {
			const player = this.#player(guildId);
			const state = this.#state(guildId);
			const next = enabled ?? !player.autoPlay;
			player.setAutoPlay(next);
			this.#publish(guildId);
			if (next && player.current === null && player.queue.size === 0 && state.lastTrack !== null) {
				void this.#autoplayFallback(player, null);
			}
			return Promise.resolve(this.snapshot(guildId));
		});
	}

	async filter(guildId: string, preset: MusicFilterPreset): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#player(guildId);
			if (preset === "clear") {
				player.filters.clear();
			} else {
				player.filters.toggle(preset);
			}
			await player.filters.apply();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async setSpeed(guildId: string, speed: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#player(guildId);
			player.filters.setSpeed(speed);
			await player.filters.apply();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async setPitch(guildId: string, pitch: number): Promise<MusicPlayerSnapshot> {
		return this.#run(guildId, async () => {
			const player = this.#player(guildId);
			player.filters.setPitch(pitch);
			await player.filters.apply();
			this.#publish(guildId);
			return this.snapshot(guildId);
		});
	}

	async setLoudnessNormalizer(guildId: string, enabled: boolean): Promise<void> {
		await this.#run(guildId, async () => {
			const player = this.#manager.players.get(guildId);
			if (player && !player.destroyed && typeof player.setLoudnessNormalizer === "function") {
				await player.setLoudnessNormalizer(enabled);
			}
		});
	}

	async setFading(guildId: string, enabled: boolean): Promise<void> {
		await this.#run(guildId, async () => {
			const player = this.#manager.players.get(guildId);
			if (!player || player.destroyed) return;
			if (enabled && typeof player.setFading === "function") {
				await player.setFading({
					enabled: true,
					trackStart: { duration: 600, curve: "linear" },
					trackEnd: { duration: 1_200, curve: "linear" },
				});
			} else if (!enabled && typeof player.clearFading === "function") {
				await player.clearFading();
			}
		});
	}

	async loadChapters(guildId: string): Promise<{ name: string; startMs: number; endMs?: number }[]> {
		const player = this.#playing(guildId);
		if (typeof player.loadChapters !== "function") return [];
		const response = (await player.loadChapters().catch(() => null)) as {
			data?: unknown;
		} | null;
		const items = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : [];
		return items
			.map((raw) => {
				if (typeof raw !== "object" || raw === null) return null;
				const item = raw as {
					name?: unknown;
					title?: unknown;
					start?: unknown;
					startMs?: unknown;
					end?: unknown;
					endMs?: unknown;
				};
				const name = typeof item.name === "string" ? item.name : typeof item.title === "string" ? item.title : null;
				const startMs =
					typeof item.startMs === "number" ? item.startMs : typeof item.start === "number" ? item.start : null;
				if (name === null || startMs === null) return null;
				const endMs = typeof item.endMs === "number" ? item.endMs : typeof item.end === "number" ? item.end : undefined;
				return { name, startMs, ...(endMs !== undefined ? { endMs } : {}) };
			})
			.filter((entry): entry is { name: string; startMs: number; endMs?: number } => entry !== null);
	}

	async loadMeaning(guildId: string, lang?: string): Promise<string | null> {
		const player = this.#playing(guildId);
		if (typeof player.loadMeaning !== "function") return null;
		const response = (await player.loadMeaning(undefined, lang).catch(() => null)) as {
			data?: unknown;
			meaning?: unknown;
			summary?: unknown;
			description?: unknown;
		} | null;
		if (!response) return null;
		const payload = (typeof response.data === "object" && response.data !== null ? response.data : response) as Record<
			string,
			unknown
		>;
		for (const key of ["meaning", "summary", "description", "text", "explanation"]) {
			if (typeof payload[key] === "string" && payload[key].trim() !== "") return payload[key].trim();
		}
		return null;
	}

	async addMix(guildId: string, query: string, volume = 35, requesterId = "mix"): Promise<unknown> {
		return this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (typeof player.addMix !== "function") throw new Error("music_mix_unavailable");
			const result: unknown = await this.#manager.search({ query, requester: requesterId });
			const tracks = extractTracks(result, requesterId, 1, true);
			const track = tracks[0];
			if (!track) throw new Error("music_no_matches");
			const created: unknown = await player.addMix(track, {
				volume: Math.max(0, Math.min(100, Math.round(volume))),
			});
			return created;
		});
	}

	async getMixes(guildId: string): Promise<unknown[]> {
		const player = this.#playing(guildId);
		if (typeof player.getMixes !== "function") return [];
		const raw: unknown = await player.getMixes().catch(() => null);
		return Array.isArray(raw) ? (raw as unknown[]) : [];
	}

	async updateMixVolume(guildId: string, mixId: string, volume: number): Promise<void> {
		await this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (typeof player.updateMixVolume !== "function") throw new Error("music_mix_unavailable");
			await player.updateMixVolume(mixId, Math.max(0, Math.min(100, Math.round(volume))));
		});
	}

	async removeMix(guildId: string, mixId: string): Promise<void> {
		await this.#run(guildId, async () => {
			const player = this.#playing(guildId);
			if (typeof player.removeMix !== "function") throw new Error("music_mix_unavailable");
			await player.removeMix(mixId);
		});
	}

	async #prepareTrackFeatures(player: Player): Promise<void> {
		const settings = await readMusicSettings(player.guildId).catch(() => null);
		if (settings !== null) {
			if (typeof player.setLoudnessNormalizer === "function") {
				await player.setLoudnessNormalizer(settings.loudnessNormalizer).catch(() => undefined);
			}
			if (settings.fadingEnabled && typeof player.setFading === "function") {
				await player
					.setFading({
						enabled: true,
						trackStart: { duration: 600, curve: "linear" },
						trackEnd: { duration: 1_200, curve: "linear" },
					})
					.catch(() => undefined);
			} else if (!settings.fadingEnabled && typeof player.clearFading === "function") {
				await player.clearFading().catch(() => undefined);
			}
			if (settings.sponsorBlock) {
				const videoId = extractYouTubeVideoId(player.current?.uri, player.current?.identifier);
				if (videoId !== null) {
					const segments = await fetchSponsorSegments(videoId);
					if (!player.destroyed && extractYouTubeVideoId(player.current?.uri, player.current?.identifier) === videoId) {
						this.#sponsorSegments.set(player.guildId, segments);
					}
				}
			}
		}
		const nextTrack = player.queue.tracks[0];
		if (nextTrack && typeof player.setNextTrack === "function") {
			await player.setNextTrack(nextTrack).catch(() => undefined);
		}
	}

	/** Fetches synced or plain lyrics directly from the active audio node before external fallback. */
	async loadNodeLyrics(
		guildId: string,
	): Promise<{ synced: boolean; lines: { ms: number; text: string }[]; plain: string | null } | null> {
		const player = this.#manager.players.get(guildId);
		const current = player?.current ?? null;
		const node = (player as { node?: unknown } | undefined)?.node as
			| {
					password?: string;
					rest?: { url?: string };
					loadLyrics?: (track: Track) => Promise<unknown>;
			  }
			| undefined;
		if (player === undefined || player.destroyed || !current?.encoded || node === undefined) {
			return null;
		}
		let raw: unknown = null;
		if (typeof node.loadLyrics === "function") {
			raw = await node.loadLyrics(current).catch(() => null);
		}
		if (raw === null && typeof node.rest?.url === "string" && typeof node.password === "string") {
			try {
				const url = `${node.rest.url.replace(/\/$/, "")}/v4/lyrics?track=${encodeURIComponent(current.encoded)}`;
				const response = await fetch(url, {
					headers: { Authorization: node.password },
					signal: AbortSignal.timeout(2_500),
				});
				if (response.ok) raw = await response.json();
			} catch {
				raw = null;
			}
		}
		if (typeof raw !== "object" || raw === null) return null;
		const data = "data" in raw && typeof raw.data === "object" && raw.data !== null ? raw.data : raw;
		const rawLines = "lines" in data && Array.isArray(data.lines) ? (data.lines as unknown[]) : [];
		const lines: { ms: number; text: string }[] = [];
		for (const entry of rawLines) {
			if (typeof entry !== "object" || entry === null) continue;
			const item = entry as {
				timestamp?: unknown;
				time?: unknown;
				startTime?: unknown;
				ms?: unknown;
				line?: unknown;
				text?: unknown;
			};
			const rawMs = Number(item.timestamp ?? item.time ?? item.startTime ?? item.ms);
			const rawText = typeof item.line === "string" ? item.line : typeof item.text === "string" ? item.text : "";
			const cleaned = rawText.replace(/<(\d+):(\d+(?:\.\d+)?)>/g, "").trim();
			if (Number.isFinite(rawMs) && rawMs >= 0) {
				lines.push({ ms: Math.round(rawMs), text: cleaned || "♪" });
			}
		}
		lines.sort((a, b) => a.ms - b.ms);
		const plainText = "text" in data && typeof data.text === "string" && data.text.trim() ? data.text.trim() : null;
		if (lines.length === 0 && plainText === null) return null;
		return { synced: lines.length > 0, lines, plain: plainText };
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

	#elapsed(state: EngineState, player: Player | undefined): number {
		const current = player?.current ?? null;
		if (current === null) return 0;
		const duration = Math.max(0, current.duration);
		if (player?.paused === true || state.status !== "playing") {
			return duration > 0 ? Math.min(duration, Math.max(0, state.positionMs)) : Math.max(0, state.positionMs);
		}
		const advanced = Math.max(0, state.positionMs) + Math.max(0, Date.now() - state.positionAt);
		return duration > 0 ? Math.min(duration, advanced) : advanced;
	}

	#rememberHistory(state: EngineState, title: string, author: string, uri?: string | null): void {
		const key = trackHistoryKey(title, author, uri);
		if (!state.historyKeys.includes(key)) {
			state.historyKeys.push(key);
			if (state.historyKeys.length > 30) state.historyKeys.shift();
		}
		if (uri) {
			const normUri = uri.trim().toLowerCase();
			if (!state.historyKeys.includes(normUri)) {
				state.historyKeys.push(normUri);
				if (state.historyKeys.length > 40) state.historyKeys.shift();
			}
		}
	}

	#isRecentlyPlayed(state: EngineState, title: string, author: string, uri?: string | null): boolean {
		if (state.historyKeys.includes(trackHistoryKey(title, author, uri))) return true;
		if (uri && state.historyKeys.includes(uri.trim().toLowerCase())) return true;
		return false;
	}

	#pruneRecommendations(player: Player, state: EngineState): void {
		if (!Array.isArray(player.recommendations) || player.recommendations.length === 0) return;
		const currentEncoded = player.current?.encoded;
		player.recommendations = player.recommendations.filter(
			(t) =>
				(currentEncoded === undefined || t.encoded !== currentEncoded) &&
				!this.#isRecentlyPlayed(state, t.title, t.author, t.uri),
		);
	}

	async #autoplayFallback(player: Player, endedTrack: Track | null): Promise<void> {
		const state = this.#state(player.guildId);
		const generation = this.#generation(player.guildId);
		if (state.autoplayBusy || player.destroyed || !player.autoPlay) return;
		const seed =
			endedTrack !== null
				? {
						title: endedTrack.title,
						author: endedTrack.author,
						uri: endedTrack.uri,
						requester: typeof endedTrack.requester === "string" ? endedTrack.requester : "autoplay",
					}
				: state.lastTrack;
		if (seed === null) {
			state.status = "idle";
			state.playbackId = undefined;
			this.#publish(player.guildId);
			return;
		}
		const requester = seed.requester ?? "autoplay";
		const cleanAuthor = cleanSeedAuthor(seed.author);
		const cleanTitle = cleanSeedTitle(seed.title);
		state.autoplayBusy = true;
		state.status = "loading";
		this.#publish(player.guildId);

		try {
			this.#rememberHistory(state, seed.title, seed.author, seed.uri);
			let chosen: Track | null = null;
			let mixTail: Track[] = [];

			let ytId = youtubeIdOf(seed.uri, endedTrack?.identifier);
			if (ytId === null && (cleanAuthor !== "" || cleanTitle !== "")) {
				const lookupQuery = `${cleanTitle} ${cleanAuthor}`.trim();
				const resolved: unknown = await this.#manager
					.search({ query: lookupQuery, source: "youtubemusic", requester })
					.catch(() => null);
				const resolvedTrack = extractTracks(resolved, requester, 5, true).at(0);
				if (resolvedTrack !== undefined) {
					ytId = youtubeIdOf(resolvedTrack.uri, resolvedTrack.identifier);
				}
			}

			if (ytId !== null && this.#canContinueAutoplay(player.guildId, generation) !== null) {
				const mixFound: unknown = await this.#manager
					.search({ query: `https://www.youtube.com/watch?v=${ytId}&list=RD${ytId}`, requester })
					.catch(() => null);
				const mixCandidates = extractTracks(mixFound, requester, 30, true).filter(
					(t) =>
						!this.#isRecentlyPlayed(state, t.title, t.author, t.uri) && !hasUnrequestedVersion(t.title, seed.title),
				);
				if (mixCandidates.length > 0) {
					chosen = mixCandidates[0] ?? null;
					mixTail = mixCandidates.slice(1, 20);
				}
			}

			if (chosen === null) {
				const deezerQuery = cleanAuthor !== "" ? cleanAuthor : cleanTitle;
				if (deezerQuery !== "") {
					const deezerCandidates = (await fetchDeezerAutoplaySeeds(deezerQuery)).filter(
						(item) => !this.#isRecentlyPlayed(state, item.title, item.author),
					);
					for (const candidate of deezerCandidates.slice(0, 3)) {
						if (this.#canContinueAutoplay(player.guildId, generation) === null) return;
						const q = `${candidate.title} ${candidate.author}`.trim();
						const found: unknown = await this.#manager
							.search({ query: q, source: "youtubemusic", requester })
							.catch(() => null);
						const tracks = extractTracks(found, requester, 10, true);
						const fresh = tracks.find(
							(t) =>
								!this.#isRecentlyPlayed(state, t.title, t.author, t.uri) && !hasUnrequestedVersion(t.title, seed.title),
						);
						if (fresh !== undefined) {
							chosen = fresh;
							break;
						}
					}
				}
			}

			if (chosen === null) {
				const queries =
					cleanAuthor !== "" && cleanTitle !== ""
						? [`${cleanAuthor} ${cleanTitle}`, cleanAuthor]
						: [cleanAuthor || cleanTitle];
				for (const query of queries) {
					if (query === "" || this.#canContinueAutoplay(player.guildId, generation) === null) {
						break;
					}
					const found: unknown = await this.#manager
						.search({ query, source: "youtubemusic", requester })
						.catch(() => null);
					const tracks = extractTracks(found, requester, 25, true);
					const fresh = tracks.find(
						(t) =>
							!this.#isRecentlyPlayed(state, t.title, t.author, t.uri) && !hasUnrequestedVersion(t.title, seed.title),
					);
					if (fresh !== undefined) {
						chosen = fresh;
						break;
					}
				}
			}

			const live = chosen !== null ? this.#canContinueAutoplay(player.guildId, generation) : null;
			if (chosen !== null && live !== null && (!live.playing || live.current === null) && live.queue.size === 0) {
				this.#rememberHistory(state, chosen.title, chosen.author, chosen.uri);
				if (mixTail.length > 0) live.recommendations = mixTail;
				this.#pruneRecommendations(live, state);
				live.queue.add([chosen]);
				const started = await live.play().catch(() => false);
				if (started) {
					state.autoplayBusy = false;
					return;
				}
			}
		} catch {
			// Fall through to idle state if recommendation resolution fails.
		}

		state.autoplayBusy = false;
		if (player.current === null) {
			state.status = "idle";
			state.playbackId = undefined;
			state.positionMs = 0;
			state.positionAt = Date.now();
			this.#publish(player.guildId);
		}
	}

	#canContinueAutoplay(guildId: string, generation: number): Player | null {
		if (this.#generation(guildId) !== generation) return null;
		const live = this.#manager.players.get(guildId);
		if (live === undefined || live.destroyed || !live.autoPlay) return null;
		return live;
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
				positionMs: 0,
				positionAt: Date.now(),
				lastTrack: null,
				historyKeys: [],
				autoplayBusy: false,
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
