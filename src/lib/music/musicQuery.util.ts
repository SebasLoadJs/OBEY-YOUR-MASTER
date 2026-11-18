import { type MusicSource, type Query } from "@lib/music/music.types";
/** What a `/play` argument turns out to be, before anything touches the network. */

const HOSTS: { pattern: RegExp; source: MusicSource }[] = [
	{ pattern: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i, source: "youtube" },
	{ pattern: /(^|\.)soundcloud\.com$/i, source: "soundcloud" },
	{ pattern: /(^|\.)spotify\.com$/i, source: "spotify" },
	{ pattern: /(^|\.)(music\.apple\.com|deezer\.com)$/i, source: "other" },
];

/** Search prefixes mapped cleanly to NyxLink sources alongside legacy `yt:` / `sc:` aliases. */
const PREFIXES: { prefix: string; source: MusicSource; nyxSource?: string }[] = [
	{ prefix: "ytmsearch:", source: "youtube", nyxSource: "youtubemusic" },
	{ prefix: "ytsearch:", source: "youtube", nyxSource: "youtube" },
	{ prefix: "spsearch:", source: "spotify", nyxSource: "spsearch" },
	{ prefix: "amsearch:", source: "other", nyxSource: "amsearch" },
	{ prefix: "dzsearch:", source: "other", nyxSource: "dzsearch" },
	{ prefix: "scsearch:", source: "soundcloud", nyxSource: "soundcloud" },
	{ prefix: "ytm:", source: "youtube", nyxSource: "youtubemusic" },
	{ prefix: "yt:", source: "youtube" },
	{ prefix: "sc:", source: "soundcloud" },
	{ prefix: "sp:", source: "spotify", nyxSource: "spsearch" },
	{ prefix: "am:", source: "other", nyxSource: "amsearch" },
	{ prefix: "dz:", source: "other", nyxSource: "dzsearch" },
];

export function sourceOfHost(hostname: string): MusicSource {
	return HOSTS.find((entry) => entry.pattern.test(hostname))?.source ?? "other";
}

/** Splits a raw argument into an address to fetch or terms to search for. */
export function resolveQuery(raw: string): Query | null {
	const trimmed = raw.trim();
	if (trimmed === "") return null;

	const url = asUrl(trimmed);
	if (url !== null) return { kind: "url", url: url.toString(), source: sourceOfHost(url.hostname) };

	const lower = trimmed.toLowerCase();
	for (const { prefix, source, nyxSource } of PREFIXES) {
		if (lower.startsWith(prefix)) {
			const terms = trimmed.slice(prefix.length).trim();
			if (terms === "") return null;
			return {
				kind: "search",
				terms,
				source,
				named: true,
				...(nyxSource !== undefined ? { nyxSource } : {}),
			};
		}
	}

	return { kind: "search", terms: trimmed, source: "youtube" };
}

/** Names that only ever lead into the host's own network, which no music service is reached by. */
const LOCAL_NAME = /(?:^|\.)(?:localhost|local|internal|lan|home\.arpa)$/i;

/** An address literal or a bare name is the host's own network rather than a site, whatever its numbers. */
function isLocalHost(hostname: string): boolean {
	return hostname.startsWith("[") || /^[\d.]+$/.test(hostname) || !hostname.includes(".") || LOCAL_NAME.test(hostname);
}

/** Only http(s) to a public name: anything else reads as search text rather than as somewhere to fetch. */
function asUrl(value: string): URL | null {
	if (!/^https?:\/\//i.test(value)) return null;

	try {
		const url = new URL(value);
		return isLocalHost(url.hostname) ? null : url;
	} catch {
		return null;
	}
}

/** Whether an address names a whole playlist rather than one track. */
export function isPlaylistUrl(url: string): boolean {
	const parsed = asUrl(url);
	if (parsed === null) return false;

	const source = sourceOfHost(parsed.hostname);

	if (source === "youtube") {
		return parsed.pathname === "/playlist" || (parsed.searchParams.has("list") && !parsed.searchParams.has("v"));
	}
	if (source === "soundcloud") return parsed.pathname.includes("/sets/");
	if (source === "spotify") return /\/(playlist|album)\//.test(parsed.pathname);

	return false;
}
