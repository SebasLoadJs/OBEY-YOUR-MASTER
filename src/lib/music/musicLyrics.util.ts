export interface LyricLine {
	ms: number;
	text: string;
}

export interface LyricsResult {
	synced: boolean;
	lines: LyricLine[];
	plain: string | null;
	source: "lrclib" | null;
}

const LRC_LINE = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

/** Parses `[mm:ss.xx]` LRC timestamps into sorted millisecond lines. */
export function parseLrc(lrc: string): LyricLine[] {
	const lines: LyricLine[] = [];
	for (const rawLine of lrc.split(/\r?\n/)) {
		const match = LRC_LINE.exec(rawLine.trim());
		if (!match) continue;
		const minutes = Number(match[1]);
		const seconds = Number(match[2]);
		const fracRaw = match[3] ?? "0";
		const fracMs = Number(fracRaw.padEnd(3, "0").slice(0, 3));
		const text = match[4]?.trim() ?? "";
		if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || !text) continue;
		lines.push({ ms: minutes * 60_000 + seconds * 1_000 + fracMs, text });
	}
	return lines.sort((a, b) => a.ms - b.ms);
}

interface LrcLibRecord {
	syncedLyrics?: string | null;
	plainLyrics?: string | null;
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

/** Fetches synced or plain lyrics from LRCLIB with a bounded 5s timeout. */
export async function fetchTrackLyrics(params: {
	title: string;
	author?: string;
	durationMs?: number;
}): Promise<LyricsResult> {
	const title = params.title.trim();
	if (!title) return emptyLyrics();

	const author = params.author?.trim() ?? "";
	const query = new URLSearchParams({ track_name: title });
	if (author) query.set("artist_name", author);
	if (params.durationMs && params.durationMs > 0) {
		query.set("duration", String(Math.round(params.durationMs / 1_000)));
	}

	try {
		const direct = await fetch(`https://lrclib.net/api/get?${query.toString()}`, {
			signal: AbortSignal.timeout(5_000),
		});
		if (direct.ok) {
			const data = (await direct.json()) as LrcLibRecord;
			const parsed = fromLrcLib(data);
			if (parsed.source !== null) return parsed;
		}
	} catch {
		// Fall through to search endpoint.
	}

	try {
		const searchQuery = new URLSearchParams({ q: author ? `${author} ${title}` : title });
		const search = await fetch(`https://lrclib.net/api/search?${searchQuery.toString()}`, {
			signal: AbortSignal.timeout(5_000),
		});
		if (!search.ok) return emptyLyrics();
		const list = await search.json();
		if (!Array.isArray(list)) return emptyLyrics();
		for (const item of list) {
			if (typeof item !== "object" || item === null) continue;
			const parsed = fromLrcLib(item as LrcLibRecord);
			if (parsed.source !== null) return parsed;
		}
	} catch {
		return emptyLyrics();
	}

	return emptyLyrics();
}
