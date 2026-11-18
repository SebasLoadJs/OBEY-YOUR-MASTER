import { type TestifyClient } from "@core/client";
import { type MusicPlayerTrack } from "@testify/shared";

export interface CatalogTrackItem {
	kind: "track";
	id: string;
	title: string;
	author: string;
	uri: string;
	artworkUrl: string | null;
	length: number;
	sourceName: string;
	albumTitle?: string;
	albumId?: string;
	artistId?: string;
}

export interface CatalogAlbumItem {
	kind: "album";
	id: string;
	title: string;
	author: string;
	uri: string;
	artworkUrl: string | null;
	totalTracks?: number;
	releaseDate?: string;
	sourceName: string;
}

export interface CatalogArtistItem {
	kind: "artist";
	id: string;
	title: string;
	uri: string;
	artworkUrl: string | null;
	fans?: number;
	sourceName: string;
}

export interface CatalogSearchBundle {
	query: string;
	tracks: CatalogTrackItem[];
	albums: CatalogAlbumItem[];
	artists: CatalogArtistItem[];
}

export interface CatalogArtistProfile {
	artist: CatalogArtistItem;
	topTracks: CatalogTrackItem[];
	albums: CatalogAlbumItem[];
}

export interface CatalogAlbumDetail {
	album: CatalogAlbumItem;
	tracks: CatalogTrackItem[];
}

interface DeezerArtistRaw {
	id?: number | string;
	name?: string;
	link?: string;
	picture_xl?: string;
	picture_big?: string;
	picture_medium?: string;
	nb_fan?: number;
}

interface DeezerAlbumRaw {
	id?: number | string;
	title?: string;
	link?: string;
	cover_xl?: string;
	cover_big?: string;
	cover_medium?: string;
	nb_tracks?: number;
	release_date?: string;
	artist?: DeezerArtistRaw;
	tracks?: { data?: DeezerTrackRaw[] };
}

interface DeezerTrackRaw {
	id?: number | string;
	title?: string;
	title_short?: string;
	link?: string;
	duration?: number;
	artist?: DeezerArtistRaw;
	album?: DeezerAlbumRaw;
}

interface DeezerList<T> {
	data?: T[];
}

interface DeezerChartRaw {
	tracks?: DeezerList<DeezerTrackRaw>;
	albums?: DeezerList<DeezerAlbumRaw>;
	artists?: DeezerList<DeezerArtistRaw>;
}

const DEEZER_API = "https://api.deezer.com";
const CACHE_TTL_MS = 300_000;
const CACHE_MAX = 200;
const cache = new Map<string, { expiresAt: number; value: unknown }>();

function readCache<T>(key: string): T | null {
	const entry = cache.get(key);
	if (entry === undefined) return null;
	if (entry.expiresAt <= Date.now()) {
		cache.delete(key);
		return null;
	}
	return entry.value as T;
}

function writeCache(key: string, value: unknown): void {
	if (cache.size >= CACHE_MAX) {
		const oldest = cache.keys().next().value;
		if (oldest !== undefined) cache.delete(oldest);
	}
	cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

async function fetchJson<T>(url: string, timeoutMs = 3_500, signal?: AbortSignal): Promise<T | null> {
	try {
		const combinedSignal =
			signal === undefined ? AbortSignal.timeout(timeoutMs) : AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
		const response = await fetch(url, {
			headers: { "User-Agent": "OBEY-Bot/2.0" },
			signal: combinedSignal,
		});
		if (!response.ok) return null;
		return (await response.json()) as T;
	} catch {
		return null;
	}
}

export function extractCatalogId(raw: string, expectedKind: "artist" | "album"): string | null {
	const trimmed = raw.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	if (trimmed.startsWith(`${expectedKind}:`)) {
		const rest = trimmed.slice(expectedKind.length + 1).trim();
		if (/^\d+$/.test(rest)) return rest;
	}
	const match = new RegExp(`deezer\\.com\\/(?:[a-z]{2}\\/)?${expectedKind}\\/(\\d+)`, "i").exec(trimmed);
	return match?.[1] ?? null;
}

function mapDeezerArtist(raw: DeezerArtistRaw | undefined): CatalogArtistItem | null {
	if (raw?.id === undefined || !raw.name) return null;
	const id = String(raw.id);
	const artworkUrl = raw.picture_big ?? raw.picture_xl ?? raw.picture_medium ?? null;
	return {
		kind: "artist",
		id,
		title: raw.name.trim(),
		uri: raw.link ?? `https://www.deezer.com/artist/${id}`,
		artworkUrl,
		...(typeof raw.nb_fan === "number" && raw.nb_fan > 0 ? { fans: raw.nb_fan } : {}),
		sourceName: "deezer",
	};
}

function mapDeezerAlbum(raw: DeezerAlbumRaw | undefined, fallbackAuthor?: string): CatalogAlbumItem | null {
	if (raw?.id === undefined || !raw.title) return null;
	const id = String(raw.id);
	const artworkUrl = raw.cover_big ?? raw.cover_xl ?? raw.cover_medium ?? null;
	const author = raw.artist?.name?.trim() ?? fallbackAuthor ?? "Various Artists";
	return {
		kind: "album",
		id,
		title: raw.title.trim(),
		author,
		uri: raw.link ?? `https://www.deezer.com/album/${id}`,
		artworkUrl,
		...(typeof raw.nb_tracks === "number" && raw.nb_tracks > 0 ? { totalTracks: raw.nb_tracks } : {}),
		...(typeof raw.release_date === "string" && raw.release_date ? { releaseDate: raw.release_date } : {}),
		sourceName: "deezer",
	};
}

function mapDeezerTrack(raw: DeezerTrackRaw | undefined, fallbackAlbum?: DeezerAlbumRaw): CatalogTrackItem | null {
	if (raw?.id === undefined || !raw.title) return null;
	const id = String(raw.id);
	const album = raw.album ?? fallbackAlbum;
	const artworkUrl = album?.cover_big ?? album?.cover_xl ?? album?.cover_medium ?? null;
	const title = (raw.title_short ?? raw.title).trim();
	const author = raw.artist?.name?.trim() ?? "Unknown";
	const albumTitle = album?.title?.trim();
	const albumId = album?.id !== undefined ? String(album.id) : undefined;
	const artistId = raw.artist?.id !== undefined ? String(raw.artist.id) : undefined;
	return {
		kind: "track",
		id,
		title,
		author,
		uri: raw.link ?? `https://www.deezer.com/track/${id}`,
		artworkUrl,
		length: Math.max(0, Number(raw.duration ?? 0)) * 1_000,
		sourceName: "deezer",
		...(albumTitle ? { albumTitle } : {}),
		...(albumId ? { albumId } : {}),
		...(artistId ? { artistId } : {}),
	};
}

function mapNyxTracks(result: unknown): CatalogTrackItem[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks)) {
		return [];
	}
	const list: CatalogTrackItem[] = [];
	for (const raw of result.tracks.slice(0, 15) as unknown[]) {
		if (typeof raw !== "object" || raw === null) continue;
		const track = raw as Partial<MusicPlayerTrack> & {
			identifier?: string;
			info?: Partial<MusicPlayerTrack> & { identifier?: string };
		};
		const title = typeof track.title === "string" ? track.title : track.info?.title;
		const author = typeof track.author === "string" ? track.author : (track.info?.author ?? "Unknown");
		const uri = typeof track.uri === "string" ? track.uri : track.info?.uri;
		const length = typeof track.length === "number" ? track.length : (track.info?.length ?? 0);
		const artworkUrl =
			typeof track.artworkUrl === "string"
				? track.artworkUrl
				: typeof track.info?.artworkUrl === "string"
					? track.info.artworkUrl
					: null;
		const sourceName = typeof track.sourceName === "string" ? track.sourceName : (track.info?.sourceName ?? "youtube");
		if (typeof title !== "string" || typeof uri !== "string" || !uri) continue;
		if (/\/shorts(?:\/|$)|\/(?:channel\/|user\/|c\/|@)/i.test(uri) || /(?:^|\s)#shorts?\b/i.test(title)) continue;
		list.push({
			kind: "track",
			id: track.identifier ?? track.info?.identifier ?? uri,
			title,
			author,
			uri,
			artworkUrl,
			length: Math.max(0, length),
			sourceName,
		});
	}
	return list;
}

/** Searches tracks, albums, and artists across NyxLink nodes and Deezer catalog metadata. */
export async function searchMusicCatalog(
	client: TestifyClient,
	rawQuery: string,
	options: {
		trackLimit?: number;
		albumLimit?: number;
		artistLimit?: number;
		timeoutMs?: number;
		signal?: AbortSignal;
	} = {},
): Promise<CatalogSearchBundle> {
	const query = rawQuery.trim();
	const trackLimit = options.trackLimit ?? 15;
	const albumLimit = options.albumLimit ?? 15;
	const artistLimit = options.artistLimit ?? 15;
	const timeoutMs = options.timeoutMs ?? 3_200;
	const cacheKey = `search:${trackLimit}:${albumLimit}:${artistLimit}:${query.toLowerCase()}`;
	const cached = readCache<CatalogSearchBundle>(cacheKey);
	if (cached !== null) return cached;

	const encoded = encodeURIComponent(query);
	const nyxSearchPromise =
		client.musicManager !== null
			? Promise.resolve(
					client.musicManager.search({
						query,
						source: "youtubemusic",
						requester: "catalog",
						...(options.signal === undefined ? {} : { signal: options.signal }),
					}),
				)
					.then((res) => mapNyxTracks(res))
					.catch(() => [] as CatalogTrackItem[])
			: Promise.resolve([] as CatalogTrackItem[]);

	const [nyxTracks, dzTracks, dzAlbums, dzArtists] = await Promise.all([
		nyxSearchPromise,
		fetchJson<DeezerList<DeezerTrackRaw>>(
			`${DEEZER_API}/search/track?q=${encoded}&limit=${String(trackLimit)}`,
			timeoutMs,
			options.signal,
		),
		fetchJson<DeezerList<DeezerAlbumRaw>>(
			`${DEEZER_API}/search/album?q=${encoded}&limit=${String(albumLimit)}`,
			timeoutMs,
			options.signal,
		),
		fetchJson<DeezerList<DeezerArtistRaw>>(
			`${DEEZER_API}/search/artist?q=${encoded}&limit=${String(artistLimit)}`,
			timeoutMs,
			options.signal,
		),
	]);

	const deezerTracks = (dzTracks?.data ?? [])
		.map((item) => mapDeezerTrack(item))
		.filter((item): item is CatalogTrackItem => item !== null);
	const seen = new Set<string>();
	const tracks: CatalogTrackItem[] = [];
	for (const item of [...nyxTracks, ...deezerTracks]) {
		const key = `${item.title.trim().toLowerCase()}::${item.author.trim().toLowerCase()}`;
		if (seen.has(key)) continue;
		seen.add(key);
		tracks.push(item);
		if (tracks.length >= trackLimit) break;
	}

	const albums = (dzAlbums?.data ?? [])
		.map((item) => mapDeezerAlbum(item))
		.filter((item): item is CatalogAlbumItem => item !== null);
	const artists = (dzArtists?.data ?? [])
		.map((item) => mapDeezerArtist(item))
		.filter((item): item is CatalogArtistItem => item !== null);

	const bundle: CatalogSearchBundle = { query, tracks, albums, artists };
	if (tracks.length > 0 || albums.length > 0 || artists.length > 0) writeCache(cacheKey, bundle);
	return bundle;
}

/** Fetches artist details, Top Tracks, and complete album/single discography. */
export async function fetchCatalogArtistProfile(artistIdOrUri: string): Promise<CatalogArtistProfile | null> {
	const id = extractCatalogId(artistIdOrUri, "artist");
	if (id === null) return null;
	const cacheKey = `artist:${id}`;
	const cached = readCache<CatalogArtistProfile>(cacheKey);
	if (cached !== null) return cached;

	const [artistRaw, topRaw, albumsRaw] = await Promise.all([
		fetchJson<DeezerArtistRaw>(`${DEEZER_API}/artist/${id}`),
		fetchJson<DeezerList<DeezerTrackRaw>>(`${DEEZER_API}/artist/${id}/top?limit=25`),
		fetchJson<DeezerList<DeezerAlbumRaw>>(`${DEEZER_API}/artist/${id}/albums?limit=30`),
	]);

	const artist = mapDeezerArtist(artistRaw ?? undefined);
	if (artist === null) return null;

	const topTracks = (topRaw?.data ?? [])
		.map((item) => mapDeezerTrack(item))
		.filter((item): item is CatalogTrackItem => item !== null);
	const albums = (albumsRaw?.data ?? [])
		.map((item) => mapDeezerAlbum(item, artist.title))
		.filter((item): item is CatalogAlbumItem => item !== null);

	const profile: CatalogArtistProfile = { artist, topTracks, albums };
	writeCache(cacheKey, profile);
	return profile;
}

/** Fetches album details and its full tracklist. */
export async function fetchCatalogAlbumDetail(albumIdOrUri: string): Promise<CatalogAlbumDetail | null> {
	const id = extractCatalogId(albumIdOrUri, "album");
	if (id === null) return null;
	const cacheKey = `album:${id}`;
	const cached = readCache<CatalogAlbumDetail>(cacheKey);
	if (cached !== null) return cached;

	const albumRaw = await fetchJson<DeezerAlbumRaw>(`${DEEZER_API}/album/${id}`);
	const album = mapDeezerAlbum(albumRaw ?? undefined);
	if (album === null || albumRaw === null) return null;

	const tracks = (albumRaw.tracks?.data ?? [])
		.map((item) => mapDeezerTrack(item, albumRaw))
		.filter((item): item is CatalogTrackItem => item !== null);

	const detail: CatalogAlbumDetail = { album, tracks };
	writeCache(cacheKey, detail);
	return detail;
}

/** Fetches current Top Tracks, Top Albums, and Top Artists charts for a genre id (`"0"` = global). */
export async function fetchCatalogChart(genreId = "0"): Promise<CatalogSearchBundle> {
	const safeId = /^\d{1,6}$/.test(genreId.trim()) ? genreId.trim() : "0";
	const cacheKey = `chart:${safeId}`;
	const cached = readCache<CatalogSearchBundle>(cacheKey);
	if (cached !== null) return cached;

	const chart = await fetchJson<DeezerChartRaw>(`${DEEZER_API}/chart/${safeId}?limit=15`);
	const tracks = (chart?.tracks?.data ?? [])
		.map((item) => mapDeezerTrack(item))
		.filter((item): item is CatalogTrackItem => item !== null);
	const albums = (chart?.albums?.data ?? [])
		.map((item) => mapDeezerAlbum(item))
		.filter((item): item is CatalogAlbumItem => item !== null);
	const artists = (chart?.artists?.data ?? [])
		.map((item) => mapDeezerArtist(item))
		.filter((item): item is CatalogArtistItem => item !== null);

	const bundle: CatalogSearchBundle = { query: "Top Charts", tracks, albums, artists };
	if (tracks.length > 0 || albums.length > 0 || artists.length > 0) writeCache(cacheKey, bundle);
	return bundle;
}

/** Resolves up to `limit` related tracks suitable for queue mixing without duplicating the seed track. */
export async function recommendSimilarTracks(
	client: TestifyClient,
	seed: { title: string; author: string },
	limit = 8,
): Promise<CatalogTrackItem[]> {
	const seedNorm = seed.title.trim().toLowerCase();
	const query = seed.author.trim() ? `${seed.author.trim()} ${seed.title.trim()}` : seed.title.trim();
	const results: CatalogTrackItem[] = [];
	const seen = new Set<string>([seedNorm]);

	const pushUnique = (items: CatalogTrackItem[]): void => {
		for (const item of items) {
			if (results.length >= limit) break;
			const key = item.title.trim().toLowerCase();
			if (seen.has(key)) continue;
			seen.add(key);
			results.push(item);
		}
	};

	const bundle = await searchMusicCatalog(client, seed.author.trim() || seed.title.trim(), {
		trackLimit: 10,
		albumLimit: 2,
		artistLimit: 2,
	});
	const primaryArtist = bundle.artists.at(0);
	if (primaryArtist !== undefined) {
		const profile = await fetchCatalogArtistProfile(primaryArtist.id);
		if (profile !== null) pushUnique(profile.topTracks);
	}
	pushUnique(bundle.tracks);

	if (results.length < limit && client.musicManager !== null) {
		try {
			const nyx: unknown = await client.musicManager.search({
				query,
				source: "youtubemusic",
				requester: "mix",
			});
			pushUnique(mapNyxTracks(nyx));
		} catch {
			// Best-effort recommendations.
		}
	}

	return results.slice(0, limit);
}

/** Converts a catalog track into a playable NyxLink query (search string when stream URL needs audio node resolution). */
export function playableCatalogQuery(track: {
	title: string;
	author: string;
	uri?: string;
	sourceName?: string;
}): string {
	const uri = track.uri?.trim() ?? "";
	if (uri && /youtube\.com|youtu\.be|soundcloud\.com|open\.spotify\.com/i.test(uri)) return uri;
	return `${track.title} ${track.author}`.trim();
}
