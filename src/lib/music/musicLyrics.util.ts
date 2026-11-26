export interface LyricLine {
	ms: number;
	text: string;
}

export interface LyricsResult {
	synced: boolean;
	lines: LyricLine[];
	plain: string | null;
	source: "node" | "lrclib" | null;
}

const LRC_TAG = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const LRC_OFFSET = /\[offset:\s*([+-]?\d+)\s*\]/i;

/** Parses `[mm:ss.xx]` LRC timestamps (including `[offset:ms]` and multi-timestamp lines) into sorted millisecond lines. */
export function parseLrc(lrc: string): LyricLine[] {
	const offsetMatch = LRC_OFFSET.exec(lrc);
	const offsetMs = offsetMatch ? Number(offsetMatch[1]) || 0 : 0;
	const lines: LyricLine[] = [];

	for (const rawLine of lrc.split(/\r?\n/)) {
		const trimmed = rawLine.trim();
		if (!trimmed) continue;
		const timestamps: number[] = [];
		LRC_TAG.lastIndex = 0;
		let match: RegExpExecArray | null;
		let lastTagEnd = 0;
		while ((match = LRC_TAG.exec(trimmed)) !== null) {
			const minutes = Number(match[1]);
			const seconds = Number(match[2]);
			const fracRaw = match[3] ?? "0";
			const fracMs = Number(fracRaw.padEnd(3, "0").slice(0, 3));
			if (Number.isFinite(minutes) && Number.isFinite(seconds)) {
				timestamps.push(Math.max(0, minutes * 60_000 + seconds * 1_000 + fracMs - offsetMs));
			}
			lastTagEnd = match.index + match[0].length;
		}
		if (timestamps.length === 0) continue;
		const body = trimmed.slice(lastTagEnd).trim() || "♪";
		for (const ms of timestamps) {
			lines.push({ ms, text: body });
		}
	}

	return lines.sort((a, b) => a.ms - b.ms);
}

interface LrcLibRecord {
	syncedLyrics?: string | null;
	plainLyrics?: string | null;
	duration?: number | null;
	trackName?: string | null;
	name?: string | null;
	artistName?: string | null;
	instrumental?: boolean | null;
}

function emptyLyrics(): LyricsResult {
	return { synced: false, lines: [], plain: null, source: null };
}

function fromLrcLib(record: LrcLibRecord): LyricsResult {
	if (typeof record.syncedLyrics === "string" && record.syncedLyrics.trim().length > 0) {
		const lines = parseLrc(record.syncedLyrics);
		if (lines.length > 0) {
			return {
				synced: true,
				lines,
				plain: typeof record.plainLyrics === "string" ? record.plainLyrics : null,
				source: "lrclib",
			};
		}
	}
	if (typeof record.plainLyrics === "string" && record.plainLyrics.trim().length > 0) {
		return { synced: false, lines: [], plain: record.plainLyrics.trim(), source: "lrclib" };
	}
	return emptyLyrics();
}

function cleanArtistName(artist: string): string {
	return artist
		.replace(/\s+-\s+Topic$/i, "")
		.replace(/VEVO$/i, "")
		.replace(/\bOfficial$/i, "")
		.trim();
}

function cleanTrackTitle(title: string, artist: string): string {
	let clean = title
		.replace(
			/\([^)]*(?:official|oficial|lyric(?:s)?|letra|audio|video|visualizer|en vivo|live|4k|hd|remaster(?:ed)?)[^)]*\)/gi,
			" ",
		)
		.replace(
			/\[[^\]]*(?:official|oficial|lyric(?:s)?|letra|audio|video|visualizer|en vivo|live|4k|hd|remaster(?:ed)?)[^\]]*\]/gi,
			" ",
		)
		.replace(/\s+/g, " ")
		.trim();
	if (artist && clean.toLowerCase().startsWith(`${artist.toLowerCase()} - `)) {
		clean = clean.slice(artist.length + 3).trim();
	}
	return clean;
}

function splitArtistAndTitle(rawTitle: string, rawAuthor: string): { title: string; artist: string } {
	let artist = cleanArtistName(rawAuthor);
	let title = cleanTrackTitle(rawTitle, artist);
	const split = /^(.{2,60}?)\s+[-–—|]\s+(.{2,100})$/.exec(title);
	if (split?.[1] && split[2] && (!artist || title.toLowerCase().includes(artist.toLowerCase()))) {
		artist = cleanArtistName(split[1]);
		title = cleanTrackTitle(split[2], artist);
	}
	title = title.replace(/\s*(?:\(|\[)?(?:feat\.?|ft\.?|con)\s+[^)\]]+(?:\)|\])?/gi, "").trim();
	return { title: title || rawTitle.trim(), artist };
}

function scoreCandidate(
	item: LrcLibRecord,
	durationSec: number,
	expectedTitle: string,
	expectedArtist: string,
): number {
	const parsed = fromLrcLib(item);
	if (parsed.source === null) return Number.NEGATIVE_INFINITY;
	let score = parsed.synced ? 1_200 : 100;
	const itemDur = typeof item.duration === "number" ? item.duration : Number.NaN;
	if (durationSec > 0 && Number.isFinite(itemDur) && itemDur > 0) {
		const diff = Math.abs(itemDur - durationSec);
		if (diff > 25) score -= 600;
		else if (diff <= 2) score += 280;
		else if (diff <= 5) score += 140;
		else score -= diff * 14;
	}
	const candName = (item.trackName ?? item.name ?? "").toLowerCase().trim();
	const expTitle = expectedTitle.toLowerCase().trim();
	if (candName && expTitle) {
		if (candName === expTitle) score += 180;
		else if (candName.includes(expTitle) || expTitle.includes(candName)) score += 70;
	}
	const candArtist = (item.artistName ?? "").toLowerCase().trim();
	const expArtist = expectedArtist.toLowerCase().trim();
	if (candArtist && expArtist) {
		if (candArtist === expArtist) score += 150;
		else if (candArtist.includes(expArtist) || expArtist.includes(candArtist)) score += 65;
	}
	if (item.instrumental === true) score -= 500;
	return score;
}

/** Fetches synced or plain lyrics from LRCLIB with YouTube title cleaning and scored candidate matching. */
export async function fetchTrackLyrics(params: {
	title: string;
	author?: string;
	durationMs?: number;
}): Promise<LyricsResult> {
	const rawTitle = params.title.trim();
	if (!rawTitle) return emptyLyrics();

	const { title, artist } = splitArtistAndTitle(rawTitle, params.author?.trim() ?? "");
	const durationSec = params.durationMs && params.durationMs > 0 ? Math.round(params.durationMs / 1_000) : 0;
	const directQuery = new URLSearchParams({ track_name: title });
	if (artist) directQuery.set("artist_name", artist);
	if (durationSec > 0) directQuery.set("duration", String(durationSec));

	let fallbackPlain: LyricsResult | null = null;
	try {
		const direct = await fetch(`https://lrclib.net/api/get?${directQuery.toString()}`, {
			signal: AbortSignal.timeout(5_000),
		});
		if (direct.ok) {
			const data = (await direct.json()) as LrcLibRecord;
			const parsed = fromLrcLib(data);
			if (parsed.synced) return parsed;
			if (parsed.source !== null) fallbackPlain = parsed;
		}
	} catch {
		// Fall through to search endpoint.
	}

	const searchAttempts = [
		...(artist ? [new URLSearchParams({ track_name: title, artist_name: artist })] : []),
		new URLSearchParams({ q: artist ? `${artist} ${title}` : title }),
	];

	let bestScore = Number.NEGATIVE_INFINITY;
	let bestResult: LyricsResult | null = null;

	for (const sq of searchAttempts) {
		try {
			const search = await fetch(`https://lrclib.net/api/search?${sq.toString()}`, {
				signal: AbortSignal.timeout(5_000),
			});
			if (!search.ok) continue;
			const list = await search.json();
			if (!Array.isArray(list)) continue;
			for (const entry of list) {
				if (typeof entry !== "object" || entry === null) continue;
				const rec = entry as LrcLibRecord;
				const score = scoreCandidate(rec, durationSec, title, artist);
				if (score > bestScore) {
					const parsed = fromLrcLib(rec);
					if (parsed.source !== null) {
						bestScore = score;
						bestResult = parsed;
					}
				}
			}
			if (bestResult?.synced === true) return bestResult;
		} catch {
			// Try next search attempt.
		}
	}

	return bestResult ?? fallbackPlain ?? emptyLyrics();
}
