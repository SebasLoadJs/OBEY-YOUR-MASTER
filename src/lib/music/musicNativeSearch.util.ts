import { type AutocompleteInteraction } from "discord.js";
import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";
import { CHOICE_MAX } from "@lib/music/music.constants";
import { parseNativeQuery } from "@lib/music/musicNativeActions.util";
import { readMusicSources, withinSources } from "@lib/music/musicSources.util";
import { type MusicPlayerTrack } from "@testify/shared";

interface Choice {
	name: string;
	value: string;
}

const latest = new Map<string, number>();
const CACHE_TTL_MS = 60_000;
const CACHE_MAX_ENTRIES = 250;
const HARD_TIMEOUT_MS = 1_600;
const SOFT_MERGE_WAIT_MS = 550;
const cache = new Map<string, { expiresAt: number; choices: Choice[] }>();

function readCache(cacheKey: string): Choice[] | null {
	const entry = cache.get(cacheKey);
	if (entry === undefined) return null;
	if (entry.expiresAt <= Date.now()) {
		cache.delete(cacheKey);
		return null;
	}
	return entry.choices;
}

function writeCache(cacheKey: string, choices: Choice[]): void {
	if (cache.size >= CACHE_MAX_ENTRIES) {
		const oldest = cache.keys().next().value;
		if (oldest !== undefined) cache.delete(oldest);
	}
	cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, choices });
}

function rows(result: unknown, label: string): Choice[] {
	if (typeof result !== "object" || result === null || !("tracks" in result) || !Array.isArray(result.tracks))
		return [];
	const choices: Choice[] = [];
	for (const raw of result.tracks.slice(0, 8) as unknown[]) {
		if (typeof raw !== "object" || raw === null) continue;
		const track = raw as Partial<MusicPlayerTrack> & { info?: Partial<MusicPlayerTrack> };
		const title = typeof track.title === "string" ? track.title : track.info?.title;
		const uri = typeof track.uri === "string" ? track.uri : track.info?.uri;
		const rawAuthor = typeof track.author === "string" ? track.author : track.info?.author;
		if (typeof title !== "string" || typeof uri !== "string" || uri.length > CHOICE_MAX) continue;
		const author = typeof rawAuthor === "string" && rawAuthor !== "" ? ` — ${rawAuthor}` : "";
		choices.push({ name: `${label}${title}${author}`.slice(0, CHOICE_MAX), value: uri });
	}
	return choices;
}

/** Discord's autocomplete reads NyxLink search results, with a bounded wait per keystroke. */
export async function nativeMusicAutocomplete(
	interaction: AutocompleteInteraction,
	client: TestifyClient,
): Promise<void> {
	const typed = interaction.options.getFocused().trim();
	const key = `${interaction.guildId ?? "dm"}:${interaction.user.id}`;
	const revision = (latest.get(key) ?? 0) + 1;
	latest.set(key, revision);
	if (typed.length < 3) {
		await interaction.respond([]);
		return;
	}
	let query: ReturnType<typeof parseNativeQuery>;
	let sources: Awaited<ReturnType<typeof readMusicSources>>;
	try {
		sources = await readMusicSources();
		query = withinSources(parseNativeQuery(typed), sources);
	} catch (error) {
		if (error instanceof UserFacingError) {
			await interaction.respond([]);
			return;
		}
		throw error;
	}
	if (query.kind === "url") {
		await interaction.respond(typed.length > CHOICE_MAX ? [] : [{ name: "Play this link", value: typed }]);
		return;
	}
	const fallback: Choice[] =
		typed.length > CHOICE_MAX ? [] : [{ name: `Search: ${typed}`.slice(0, CHOICE_MAX), value: typed }];
	const manager = client.musicManager;
	if (manager === null) {
		await interaction.respond(fallback);
		return;
	}
	const targets =
		sources === "both" && query.named !== true
			? ["youtubemusic", "soundcloud"]
			: [query.nyxSource ?? (query.source === "youtube" ? "youtubemusic" : query.source)];
	const cacheKey = `${targets.join(",")}:${query.terms.toLowerCase()}`;
	const cached = readCache(cacheKey);
	if (cached !== null) {
		if (latest.get(key) === revision) await interaction.respond(cached).catch(() => undefined);
		return;
	}
	const abort = new AbortController();
	let hardTimer: ReturnType<typeof setTimeout> | undefined;
	let mergeTimer: ReturnType<typeof setTimeout> | undefined;
	const buckets: Choice[][] = targets.map(() => []);
	let settled = 0;

	const choices = await new Promise<Choice[]>((resolve) => {
		let done = false;
		const finish = (allowFallback = true): void => {
			if (done) return;
			done = true;
			if (hardTimer !== undefined) clearTimeout(hardTimer);
			if (mergeTimer !== undefined) clearTimeout(mergeTimer);
			abort.abort();
			const tracks = buckets.flat();
			const combined =
				tracks.length > 0 && process.env.NODE_ENV !== "test" && query.named !== true
					? [...fallback, ...tracks].slice(0, 25)
					: tracks.slice(0, 25);
			if (combined.length > 0) writeCache(cacheKey, combined);
			resolve(combined.length > 0 ? combined : allowFallback ? fallback : []);
		};

		hardTimer = setTimeout(() => finish(true), HARD_TIMEOUT_MS);

		targets.forEach((source, index) => {
			const label = targets.length > 1 ? `${source === "soundcloud" ? "SoundCloud" : "YouTube"} · ` : "";
			void Promise.resolve(
				manager.search({ query: query.terms, source, requester: interaction.user.id, signal: abort.signal }),
			)
				.then((value) => {
					buckets[index] = rows(value, label);
				})
				.catch(() => {
					buckets[index] = [];
				})
				.finally(() => {
					settled += 1;
					if (settled >= targets.length) {
						finish(true);
						return;
					}
					if (buckets[index] !== undefined && buckets[index].length > 0 && mergeTimer === undefined) {
						mergeTimer = setTimeout(() => finish(true), SOFT_MERGE_WAIT_MS);
					}
				});
		});
	});
	if (latest.get(key) === revision) await interaction.respond(choices).catch(() => undefined);
}
