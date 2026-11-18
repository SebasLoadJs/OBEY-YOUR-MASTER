import { type AutocompleteInteraction } from "discord.js";
import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";
import { CHOICE_MAX } from "@lib/music/music.constants";
import { requestedQuery } from "@lib/music/musicActions.util";
import { readMusicSources, withinSources } from "@lib/music/musicSources.util";
import { type MusicPlayerTrack } from "@testify/shared";

interface Choice {
	name: string;
	value: string;
}

const latest = new Map<string, number>();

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
	let query: ReturnType<typeof requestedQuery>;
	let sources: Awaited<ReturnType<typeof readMusicSources>>;
	try {
		sources = await readMusicSources();
		query = withinSources(requestedQuery(typed), sources);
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
			: [query.source === "youtube" ? "youtubemusic" : query.source];
	const abort = new AbortController();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const timeout = new Promise<Choice[]>((resolve) => {
		timer = setTimeout(() => {
			abort.abort();
			resolve(fallback);
		}, 2_400);
	});
	const search = Promise.allSettled(
		targets.map((source) =>
			manager.search({ query: query.terms, source, requester: interaction.user.id, signal: abort.signal }),
		),
	).then((answers) => {
		const found = answers.flatMap((answer, index) =>
			answer.status === "fulfilled"
				? rows(
						answer.value,
						targets.length > 1 ? `${targets[index] === "soundcloud" ? "SoundCloud" : "YouTube"} · ` : "",
					)
				: [],
		);
		return found.length > 0 ? found.slice(0, 25) : fallback;
	});
	try {
		const choices = await Promise.race([search, timeout]);
		if (latest.get(key) === revision) await interaction.respond(choices);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}
