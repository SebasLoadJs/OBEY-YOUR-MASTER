import { emojiText } from "@config/emojis";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import {
	container,
	containerMessage,
	divider,
	gallery,
	reply,
	sectionWithThumbnail,
	text,
	withoutPings,
} from "@lib/discord";
import { truncate } from "@lib/format";

interface JikanAnimeItem {
	title?: string;
	title_english?: string | null;
	url?: string;
	episodes?: number | null;
	score?: number | null;
	status?: string | null;
	synopsis?: string | null;
	images?: { jpg?: { large_image_url?: string; image_url?: string } };
}

interface JikanResponse {
	data?: JikanAnimeItem[];
}

interface NekosResponse {
	results?: { url?: string; anime_name?: string }[];
}

const ANIME_ACTIONS = ["hug", "pat", "slap", "poke", "cuddle", "wave", "dance", "wink", "smile", "cry"] as const;

const ACTION_COPY: Record<(typeof ANIME_ACTIONS)[number], { en: string; es: string }> = {
	hug: { en: "hugs", es: "abraza a" },
	pat: { en: "pats", es: "acaricia a" },
	slap: { en: "slaps", es: "abofetea a" },
	poke: { en: "pokes", es: "pica a" },
	cuddle: { en: "cuddles", es: "se acurruca con" },
	wave: { en: "waves at", es: "saluda a" },
	dance: { en: "dances with", es: "baila con" },
	wink: { en: "winks at", es: "guiña un ojo a" },
	smile: { en: "smiles at", es: "sonríe a" },
	cry: { en: "cries with", es: "llora con" },
};

export default defineCommand({
	name: "anime",
	description: "Searches anime info and sends anime reaction GIFs.",
	category: "fun",
	subcommands: [
		{
			name: "search",
			description: "Looks up details for an anime series or film.",
			options: [
				{
					name: "query",
					description: "Anime title to look up.",
					type: "string",
					required: true,
					maxLength: 150,
				},
			],
			async run(interaction) {
				const query = interaction.options.getString("query", true).trim();
				const es = readerLanguage(interaction) === "es";
				await interaction.deferReply();

				let payload: JikanResponse | null = null;
				try {
					const response = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=1`, {
						signal: AbortSignal.timeout(4_000),
					});
					if (response.ok) payload = (await response.json()) as JikanResponse;
				} catch {
					payload = null;
				}

				const anime = payload?.data?.at(0);
				if (!anime?.title) {
					throw new UserFacingError(
						es ? `No encontré resultados de anime para **${query}**.` : `No anime found for **${query}**.`,
					);
				}

				const title = anime.title_english ?? anime.title;
				const episodes = anime.episodes !== null && anime.episodes !== undefined ? String(anime.episodes) : "?";
				const score = anime.score !== null && anime.score !== undefined ? `${String(anime.score)}/10` : "N/A";
				const status = anime.status ?? "Unknown";
				const imageUrl = anime.images?.jpg?.large_image_url ?? anime.images?.jpg?.image_url ?? null;
				const synopsis = anime.synopsis ? truncate(anime.synopsis.replace(/\s+/g, " "), 550) : "";

				const header = anime.url ? `## [${truncate(title, 80)}](${anime.url})` : `## ${truncate(title, 80)}`;
				const metaLine = `-# ${emojiText("star")} ${score} · ${emojiText("video")} ${episodes} ${es ? "episodios" : "episodes"} · ${status}`;
				const cardText = `${header}\n${metaLine}${synopsis ? `\n\n${synopsis}` : ""}`;

				await reply(
					interaction,
					withoutPings(
						containerMessage(
							container({
								category: "fun",
								parts: [imageUrl !== null ? sectionWithThumbnail(cardText, imageUrl) : text(cardText)],
							}),
						),
					),
				);
			},
		},
		{
			name: "action",
			description: "Sends an anime emotion or reaction GIF.",
			options: [
				{
					name: "kind",
					description: "Which anime reaction to send.",
					type: "string",
					required: true,
					choices: ANIME_ACTIONS.map((kind) => ({ name: kind, value: kind })),
				},
				{
					name: "user",
					description: "Target member (optional).",
					type: "user",
				},
			],
			async run(interaction) {
				const kind = interaction.options.getString("kind", true) as (typeof ANIME_ACTIONS)[number];
				const target = interaction.options.getUser("user");
				const es = readerLanguage(interaction) === "es";
				await interaction.deferReply();

				let gifUrl: string | null = null;
				let animeName: string | undefined;
				try {
					const response = await fetch(`https://nekos.best/api/v2/${kind}`, {
						signal: AbortSignal.timeout(4_000),
					});
					if (response.ok) {
						const data = (await response.json()) as NekosResponse;
						const first = data.results?.at(0);
						if (first?.url) {
							gifUrl = first.url;
							animeName = first.anime_name;
						}
					}
				} catch {
					gifUrl = null;
				}

				const verb = es ? ACTION_COPY[kind].es : ACTION_COPY[kind].en;
				const headline =
					target !== null
						? `**${interaction.user.displayName}** ${verb} **${target.displayName}**`
						: `**${interaction.user.displayName}** (${kind})`;

				await reply(
					interaction,
					withoutPings(
						containerMessage(
							container({
								category: "fun",
								parts: [
									text(`${emojiText("fire")} ${headline}`),
									...(gifUrl !== null ? [gallery(gifUrl, animeName)] : []),
									...(animeName ? [divider(), text(`-# Anime: ${animeName}`)] : []),
								],
							}),
						),
					),
				);
			},
		},
	],
});
