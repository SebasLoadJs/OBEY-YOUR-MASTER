import { type GuildMember, PermissionFlagsBits } from "discord.js";
import { emojiText } from "@config/emojis";
import { type ComponentInteraction, defineButton } from "@core/button";
import { checkMusicControl, refusalText } from "@core/checks";
import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { toggleLikedSong } from "@database/repositories/musicLibraryRepository";
import { embed } from "@lib/discord";
import { formatDuration } from "@lib/format";
import {
	applyMusicSettings,
	buildLivePanelPayload,
	enqueueCatalogTracks,
	MUSIC_FILTER_PRESETS,
	MUSIC_ID,
	MUSIC_LIMITS,
	type MusicFilterPreset,
	musicSystemPanel,
	readMusicSettings,
	recommendSimilarTracks,
	requireMusicEngine,
	sameNativeChannel,
	throwMusicEngineError,
	toggleLiveLyrics,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";

const SYSTEM_ACTIONS = new Set([
	"system-on",
	"system-off",
	"djroles",
	"toggle-sponsorblock",
	"toggle-normalize",
	"toggle-fading",
	"toggle-crossfade",
]);
const PLAYER_ACTIONS = new Set([
	"pause",
	"resume",
	"previous",
	"skip",
	"stop",
	"loop",
	"shuffle",
	"volume",
	"autoplay",
	"mix",
	"filter",
	"like",
	"lyrics",
	"page",
	"refresh",
	"chapters",
	"meaning",
	"speed-slow",
	"speed-normal",
	"speed-fast",
]);
const NEXT_LOOP = { none: "track", track: "queue", queue: "none" } as const;
const FILTER_SET = new Set<string>(MUSIC_FILTER_PRESETS);

async function runSystemAction(
	interaction: ComponentInteraction,
	action: string,
	client: TestifyClient,
): Promise<void> {
	const guild = interaction.guild;
	if (guild === null || !interaction.isMessageComponent()) return;
	const member = interaction.member as GuildMember;
	if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
		throw new UserFacingError("You need the Manage Server permission to change the music system.");
	}
	let note: string;
	if (action === "djroles") {
		if (!interaction.isRoleSelectMenu()) return;
		const djRoleIds = interaction.values.slice(0, MUSIC_LIMITS.maxDjRoles);
		await applyMusicSettings(guild.id, { djRoleIds }, interaction.user.id);
		note = djRoleIds.length === 0 ? "Opened the player up to everybody." : "Updated the DJ roles.";
	} else if (action === "toggle-sponsorblock") {
		const current = await readMusicSettings(guild.id);
		const sponsorBlock = !current.sponsorBlock;
		await applyMusicSettings(guild.id, { sponsorBlock }, interaction.user.id);
		await client.musicEngine?.setSponsorBlock(guild.id, sponsorBlock).catch(() => undefined);
		note = `SponsorBlock ${sponsorBlock ? "enabled" : "disabled"}.`;
	} else if (action === "toggle-normalize") {
		const current = await readMusicSettings(guild.id);
		const loudnessNormalizer = !current.loudnessNormalizer;
		await applyMusicSettings(guild.id, { loudnessNormalizer }, interaction.user.id);
		await client.musicEngine?.setLoudnessNormalizer(guild.id, loudnessNormalizer).catch(() => undefined);
		note = `Loudness normalizer ${loudnessNormalizer ? "enabled" : "disabled"}.`;
	} else if (action === "toggle-fading") {
		const current = await readMusicSettings(guild.id);
		const fadingEnabled = !current.fadingEnabled;
		await applyMusicSettings(guild.id, { fadingEnabled }, interaction.user.id);
		await client.musicEngine?.setFading(guild.id, fadingEnabled).catch(() => undefined);
		note = `Smooth fading ${fadingEnabled ? "enabled" : "disabled"}.`;
	} else if (action === "toggle-crossfade") {
		const current = await readMusicSettings(guild.id);
		const crossfadeEnabled = !current.crossfadeEnabled;
		await applyMusicSettings(guild.id, { crossfadeEnabled }, interaction.user.id);
		await client.musicEngine?.setCrossfade(guild.id, crossfadeEnabled).catch(() => undefined);
		note = `Crossfade ${crossfadeEnabled ? "enabled (4s smart)" : "disabled"}.`;
	} else {
		const enabled = action === "system-on";
		await applyMusicSettings(guild.id, { enabled }, interaction.user.id);
		note = enabled ? "Music is on." : "Music is off.";
	}
	await interaction.update(musicSystemPanel(await readMusicSettings(guild.id), interaction.user.id, note));
}

export default recordsSettings(
	["music.update"],
	defineButton({
		id: MUSIC_ID,
		async run(interaction, { client, action, args }) {
			const guild = interaction.guild;
			if (guild === null) return;
			if (SYSTEM_ACTIONS.has(action)) {
				await runSystemAction(interaction, action, client);
				return;
			}
			if (!interaction.isMessageComponent() || !PLAYER_ACTIONS.has(action)) return;
			const isFilterSelect = action === "filter" && interaction.isStringSelectMenu();
			if (!isFilterSelect && !interaction.isButton()) return;

			const engine = requireMusicEngine(client);
			const snapshot = engine.snapshot(guild.id);
			const member = interaction.member as GuildMember;
			const language = readerLanguage(interaction);
			const es = language === "es";

			if (action === "like") {
				const current = snapshot.current;
				if (current === null) {
					throw new UserFacingError(es ? "No hay ninguna canción sonando." : "Nothing is playing right now.");
				}
				const result = await toggleLikedSong(interaction.user.id, {
					trackId: current.uri ?? `${current.title}:${current.author}`,
					uri: current.uri ?? "",
					title: current.title,
					author: current.author,
					artworkUrl: current.artworkUrl,
					length: current.length,
					sourceName: current.sourceName,
				});
				await interaction.reply({
					content: result.liked
						? `${emojiText("heart")} ${es ? `Añadida **${current.title}** a tus Favoritos.` : `Added **${current.title}** to your Liked Songs.`}`
						: `${emojiText("heart")} ${es ? `Quitada **${current.title}** de tus Favoritos.` : `Removed **${current.title}** from your Liked Songs.`}`,
					ephemeral: true,
				});
				return;
			}

			if (action !== "refresh" && action !== "page") {
				const refusal = await checkMusicControl(client, {
					userId: interaction.user.id,
					guildId: guild.id,
					member,
				});
				if (refusal !== null) throw new UserFacingError(refusalText(refusal));
				if (snapshot.voiceChannelId === null || snapshot.status === "disconnected") {
					throw new UserFacingError(
						es
							? "No hay nada sonando. Usa `/play` para empezar."
							: "Nothing is playing. Use `/play` to start something.",
					);
				}
				sameNativeChannel(snapshot, member);
			}

			if (action === "lyrics") {
				await interaction.deferUpdate();
				const started = await toggleLiveLyrics(interaction, client, engine, guild.id, language, true);
				if (!started) {
					await interaction
						.followUp({
							content: `${emojiText("lyrics")} ${es ? "Letras en vivo detenidas (o no disponibles)." : "Live karaoke lyrics stopped (or unavailable)."}`,
							ephemeral: true,
						})
						.catch(() => undefined);
				}
				return;
			}

			let page = 0;
			let note: string | undefined;
			await interaction.deferUpdate();
			try {
				switch (action) {
					case "pause":
						await engine.pause(guild.id);
						break;
					case "resume":
						await engine.resume(guild.id);
						break;
					case "previous":
						await engine.previous(guild.id);
						break;
					case "skip":
						await engine.skip(guild.id);
						break;
					case "stop":
						await engine.stop(guild.id);
						break;
					case "loop":
						await engine.loop(guild.id, NEXT_LOOP[snapshot.loop]);
						break;
					case "shuffle":
						await engine.shuffle(guild.id);
						break;
					case "volume":
						await engine.volume(guild.id, Number(args.at(0)));
						break;
					case "autoplay": {
						const updated = await engine.autoplay(guild.id);
						note =
							updated.autoPlay === true
								? es
									? "Autoplay activado."
									: "Autoplay enabled."
								: es
									? "Autoplay desactivado."
									: "Autoplay disabled.";
						break;
					}
					case "filter": {
						const preset = interaction.isStringSelectMenu() ? interaction.values[0] : args[0];
						if (preset === undefined || !FILTER_SET.has(preset)) return;
						await engine.filter(guild.id, preset as MusicFilterPreset);
						note =
							preset === "clear"
								? es
									? "Filtros limpiados."
									: "Cleared audio filters."
								: es
									? `Filtro actualizado: **${preset}**.`
									: `Updated filter: **${preset}**.`;
						break;
					}
					case "speed-slow":
					case "speed-normal":
					case "speed-fast": {
						const rate = action === "speed-slow" ? 0.85 : action === "speed-fast" ? 1.25 : 1.0;
						await engine.setSpeed(guild.id, rate);
						note = es ? `Velocidad ajustada a **${rate}x**.` : `Playback speed set to **${rate}x**.`;
						break;
					}
					case "chapters": {
						const chapters = await engine.loadChapters(guild.id);
						await interaction
							.followUp({
								embeds: [
									embed({
										category: "music",
										title: `${emojiText("music")} ${es ? "Capítulos" : "Track chapters"}`,
										description:
											chapters.length === 0
												? es
													? "Esta canción no tiene capítulos disponibles."
													: "No chapters available for this track."
												: chapters
														.slice(0, 20)
														.map(
															(ch, idx) =>
																`\`${String(idx + 1).padStart(2, "0")}.\` **${formatDuration(ch.startMs)}** — ${ch.name}`,
														)
														.join("\n"),
									}),
								],
								ephemeral: true,
							})
							.catch(() => undefined);
						return;
					}
					case "meaning": {
						const meaning = await engine.loadMeaning(guild.id, language);
						await interaction
							.followUp({
								embeds: [
									embed({
										category: "music",
										title: `${emojiText("lyrics")} ${snapshot.current?.title ?? (es ? "Significado" : "Track meaning")}`,
										description:
											meaning?.slice(0, 4_000) ??
											(es
												? "No hay significado disponible para esta canción en el nodo."
												: "No meaning available for this track on this node."),
									}),
								],
								ephemeral: true,
							})
							.catch(() => undefined);
						return;
					}
					case "mix": {
						const current = snapshot.current;
						if (current === null) return;
						const similar = await recommendSimilarTracks(client, { title: current.title, author: current.author }, 6);
						if (similar.length === 0) {
							await interaction
								.followUp({
									content: es
										? "No encontré canciones similares en este momento."
										: "Could not find similar tracks right now.",
									ephemeral: true,
								})
								.catch(() => undefined);
							return;
						}
						await enqueueCatalogTracks(client, {
							guildId: guild.id,
							member,
							textChannelId: interaction.channelId,
							requesterId: interaction.user.id,
							tracks: similar,
							limit: 6,
						});
						note = es
							? `Añadidas ${String(similar.length)} canciones similares a la cola.`
							: `Added ${String(similar.length)} similar tracks to the queue.`;
						break;
					}
					case "page":
						page = Number(args.at(0) ?? 0);
						break;
					case "refresh":
						break;
					default:
						return;
				}
			} catch (error) {
				throwMusicEngineError(error);
			}
			await interaction.editReply(
				await buildLivePanelPayload(engine.snapshot(guild.id), interaction.user.id, page, note, language, client),
			);
		},
	}),
);
