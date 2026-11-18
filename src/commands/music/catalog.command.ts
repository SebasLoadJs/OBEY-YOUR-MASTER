import { emojiText } from "@config/emojis";
import { asMember, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import {
	addTrackToPlaylist,
	deleteUserPlaylist,
	listUserPlaylists,
} from "@database/repositories/musicLibraryRepository";
import { container, containerMessage, reply, text, withoutPings } from "@lib/discord";
import { truncate } from "@lib/format";
import { enqueueCatalogTracks, requireMusicEngine, showCatalogExplorer, showNativePanel } from "@lib/music";

export default defineCommand({
	name: "catalog",
	description: "Explores artists, albums, charts, liked songs, history and playlists.",
	category: "music",
	aliases: ["library", "cat"],
	guildOnly: true,
	subcommands: [
		{
			name: "search",
			description: "Explores tracks, albums, artists, top tracks and discography.",
			options: [
				{
					name: "query",
					description: "Artist, album or track to explore.",
					type: "string",
					required: true,
					maxLength: 200,
				},
			],
			async run(interaction, client) {
				const query = interaction.options.getString("query", true).trim();
				await interaction.deferReply();
				await showCatalogExplorer(interaction, client, { kind: "search", query });
			},
		},
		{
			name: "discover",
			description: "Shows trending Top Charts for tracks, albums and artists.",
			options: [
				{
					name: "genre",
					description: "Genre ID (0 for global charts, 132 Pop, 116 Rap, 152 Rock).",
					type: "string",
				},
			],
			async run(interaction, client) {
				const genre = interaction.options.getString("genre")?.trim();
				await interaction.deferReply();
				await showCatalogExplorer(interaction, client, {
					kind: "discover",
					...(genre ? { genreId: genre } : {}),
				});
			},
		},
		{
			name: "likes",
			description: "Shows your liked songs and lets you play them.",
			async run(interaction, client) {
				await interaction.deferReply();
				await showCatalogExplorer(interaction, client, { kind: "likes", userId: interaction.user.id });
			},
		},
		{
			name: "history",
			description: "Shows recently played tracks in this server.",
			async run(interaction, client) {
				const guild = inGuild(interaction);
				await interaction.deferReply();
				await showCatalogExplorer(interaction, client, { kind: "history", guildId: guild.id });
			},
		},
		{
			name: "playlist",
			description: "Manages your personal music playlists synced with the web dashboard.",
			options: [
				{
					name: "action",
					description: "What to do with your playlists.",
					type: "string",
					required: true,
					choices: [
						{ name: "list", value: "list" },
						{ name: "save", value: "save" },
						{ name: "load", value: "load" },
						{ name: "delete", value: "delete" },
					],
				},
				{
					name: "name",
					description: "Playlist name (required for save, load, delete).",
					type: "string",
					maxLength: 80,
				},
			],
			async run(interaction, client) {
				const guild = inGuild(interaction);
				const es = readerLanguage(interaction) === "es";
				const action = interaction.options.getString("action", true);
				const name = interaction.options.getString("name")?.trim() ?? "";
				const userId = interaction.user.id;

				if (action === "list") {
					const lists = await listUserPlaylists(userId);
					const body =
						lists.length === 0
							? es
								? "No tienes playlists guardadas todavía. Usa `/catalog playlist action:save name:...` mientras suena música."
								: "You have no saved playlists yet. Use `/catalog playlist action:save name:...` while music is playing."
							: lists
									.slice(0, 15)
									.map(
										(item, index) =>
											`\`${String(index + 1)}.\` **${truncate(item.name, 50)}** — ${String(item.tracks.length)} ${es ? "pistas" : "tracks"}`,
									)
									.join("\n");
					await reply(
						interaction,
						withoutPings(
							containerMessage(
								container({
									category: "music",
									parts: [text(`## ${emojiText("queue")} ${es ? "Tus Playlists" : "Your Playlists"}`), text(body)],
								}),
							),
						),
					);
					return;
				}

				if (!name) {
					throw new UserFacingError(
						es ? "Debes indicar el nombre de la playlist en `name`." : "Please provide a playlist `name`.",
					);
				}

				if (action === "delete") {
					const deleted = await deleteUserPlaylist(userId, name);
					if (!deleted) {
						throw new UserFacingError(
							es ? `No encontré la playlist **${name}**.` : `Could not find playlist **${name}**.`,
						);
					}
					await reply(
						interaction,
						withoutPings(
							containerMessage(
								container({
									category: "music",
									parts: [
										text(
											`${emojiText("success")} ${es ? `Playlist **${name}** eliminada.` : `Deleted playlist **${name}**.`}`,
										),
									],
								}),
							),
						),
					);
					return;
				}

				if (action === "save") {
					const snapshot = requireMusicEngine(client).snapshot(guild.id);
					const tracks = [snapshot.current, ...snapshot.queue].filter(
						(item): item is NonNullable<typeof item> => item !== null,
					);
					if (tracks.length === 0) {
						throw new UserFacingError(
							es ? "No hay canciones sonando ni en cola para guardar." : "Nothing is playing or queued to save.",
						);
					}
					await interaction.deferReply();
					let savedCount = 0;
					for (const track of tracks.slice(0, 50)) {
						await addTrackToPlaylist(userId, name, {
							trackId: track.uri ?? `${track.title}:${track.author}`,
							uri: track.uri ?? "",
							title: track.title,
							author: track.author,
							artworkUrl: track.artworkUrl,
							length: track.length,
							sourceName: track.sourceName,
						});
						savedCount += 1;
					}
					await reply(
						interaction,
						withoutPings(
							containerMessage(
								container({
									category: "music",
									parts: [
										text(
											`${emojiText("success")} ${es ? `Guardadas **${String(savedCount)}** canciones en **${name}**.` : `Saved **${String(savedCount)}** tracks to **${name}**.`}`,
										),
									],
								}),
							),
						),
					);
					return;
				}

				if (action === "load") {
					const lists = await listUserPlaylists(userId);
					const match = lists.find((item) => item.name.toLowerCase() === name.toLowerCase());
					if (match === undefined || match.tracks.length === 0) {
						throw new UserFacingError(
							es ? `No encontré pistas en la playlist **${name}**.` : `Could not find tracks in playlist **${name}**.`,
						);
					}
					await interaction.deferReply();
					const batch = match.tracks.map((item) => ({
						title: typeof item.info?.title === "string" && item.info.title ? item.info.title : item.url,
						author: typeof item.info?.author === "string" ? item.info.author : "Unknown",
						uri: item.url,
						sourceName: typeof item.info?.sourceName === "string" ? item.info.sourceName : "youtube",
					}));
					const snapshot = await enqueueCatalogTracks(client, {
						guildId: guild.id,
						member: asMember(interaction),
						textChannelId: interaction.channel?.id ?? null,
						requesterId: userId,
						tracks: batch,
						limit: 20,
					});
					await showNativePanel(
						interaction,
						snapshot,
						es
							? `Playlist **${match.name}** cargada (${String(Math.min(batch.length, 20))} pistas).`
							: `Loaded playlist **${match.name}** (${String(Math.min(batch.length, 20))} tracks).`,
					);
				}
			},
		},
	],
});
