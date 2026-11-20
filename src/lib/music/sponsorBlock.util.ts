export const SPONSORBLOCK_CATEGORIES = [
	"sponsor",
	"selfpromo",
	"interaction",
	"intro",
	"outro",
	"music_offtopic",
] as const;

export type SponsorBlockCategory = (typeof SPONSORBLOCK_CATEGORIES)[number];

export interface SponsorSegment {
	category: string;
	startMs: number;
	endMs: number;
}

const YOUTUBE_ID_RE =
	/(?:youtube\.com\/watch\?[^\s]*v=|youtu\.be\/|music\.youtube\.com\/watch\?[^\s]*v=)([A-Za-z0-9_-]{11})/;
const BARE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** Extracts a YouTube 11-character video ID from a track URI or identifier, or null when not a YouTube track. */
export function extractYouTubeVideoId(uri?: string | null, identifier?: string | null): string | null {
	if (typeof uri === "string") {
		const match = YOUTUBE_ID_RE.exec(uri);
		if (match?.[1]) return match[1];
	}
	if (typeof identifier === "string" && BARE_ID_RE.test(identifier)) {
		return identifier;
	}
	return null;
}

/** Fetches SponsorBlock skip segments for a YouTube video, returning `[]` on 404 or network failure. */
export async function fetchSponsorSegments(
	videoId: string,
	categories: readonly SponsorBlockCategory[] = SPONSORBLOCK_CATEGORIES,
): Promise<SponsorSegment[]> {
	const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=${encodeURIComponent(JSON.stringify(categories))}`;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 2_500);
	try {
		const response = await fetch(url, { signal: controller.signal });
		if (!response.ok) return [];
		const payload: unknown = await response.json();
		if (!Array.isArray(payload)) return [];
		const segments: SponsorSegment[] = [];
		for (const item of payload) {
			if (typeof item !== "object" || item === null) continue;
			const raw = item as { category?: unknown; segment?: unknown };
			if (typeof raw.category !== "string" || !Array.isArray(raw.segment) || raw.segment.length < 2) continue;
			const startSec = Number(raw.segment[0]);
			const endSec = Number(raw.segment[1]);
			if (!Number.isFinite(startSec) || !Number.isFinite(endSec) || endSec <= startSec) continue;
			segments.push({
				category: raw.category,
				startMs: Math.round(startSec * 1_000),
				endMs: Math.round(endSec * 1_000),
			});
		}
		return segments.sort((a, b) => a.startMs - b.startMs);
	} catch {
		return [];
	} finally {
		clearTimeout(timer);
	}
}

/** Returns the first segment currently covering `positionMs` (with a 400ms buffer before the end), or null. */
export function findActiveSponsorSegment(
	segments: readonly SponsorSegment[],
	positionMs: number,
): SponsorSegment | null {
	for (const seg of segments) {
		if (positionMs >= seg.startMs && positionMs < seg.endMs - 400) {
			return seg;
		}
	}
	return null;
}
