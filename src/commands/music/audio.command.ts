import { PermissionFlagsBits } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { asMember, type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { embed, reply } from "@lib/discord";
import { formatDuration } from "@lib/format";
import {
	applyMusicSettings,
	requireMusicEngine,
	requireMusicPlayer,
	sameNativeChannel,
	showNativePanel,
} from "@lib/music";
import { type MusicPlayerSnapshot } from "@testify/shared";

function playerOf(interaction: CommandInput, client: TestifyClient): MusicPlayerSnapshot {
	const member = asMember(interaction);
	const snapshot = requireMusicPlayer(client, member.guild.id);
	sameNativeChannel(snapshot, member);
	return snapshot;
}

export default defineCommand({
	name: "audio",
	description: "Advanced NyxLink audio tools: speed, pitch, SponsorBlock, chapters, meaning, and mixes.",
	category: "music",
	guildOnly: true,
	subcommands: [
		{
			name: "speed",
			description: "Changes playback speed (50% to 200%).",
			options: [
				{
					name: "percent",
					description: "Speed percentage (100 = normal).",
					type: "integer",
					required: true,
					min: 50,
					max: 200,
				},
			],
			async run(interaction, client) {
				const snapshot = playerOf(interaction, client);
				const percent = interaction.options.getInteger("percent", true);
				const next = await requireMusicEngine(client).setSpeed(snapshot.guildId, percent / 100);
				await showNativePanel(interaction, next, `Playback speed set to **${percent}%**.`);
			},
		},
		{
			name: "pitch",
			description: "Changes playback pitch (50% to 200%).",
			options: [
				{
					name: "percent",
					description: "Pitch percentage (100 = normal).",
					type: "integer",
					required: true,
					min: 50,
					max: 200,
				},
			],
			async run(interaction, client) {
				const snapshot = playerOf(interaction, client);
				const percent = interaction.options.getInteger("percent", true);
				const next = await requireMusicEngine(client).setPitch(snapshot.guildId, percent / 100);
				await showNativePanel(interaction, next, `Playback pitch set to **${percent}%**.`);
			},
		},
		{
			name: "chapters",
			description: "Shows chapters for the current YouTube track (if available).",
			async run(interaction, client) {
				const snapshot = requireMusicPlayer(client, inGuild(interaction).id);
				const chapters = await requireMusicEngine(client).loadChapters(snapshot.guildId);
				if (chapters.length === 0) {
					throw new UserFacingError("No chapters were found for the current track.");
				}
				const lines = chapters
					.slice(0, 20)
					.map((ch, idx) => `\`${String(idx + 1).padStart(2, "0")}.\` **${formatDuration(ch.startMs)}** — ${ch.name}`);
				await reply(interaction, {
					embeds: [
						embed({
							category: "music",
							title: `${emojiText("music")} Track chapters`,
							description: lines.join("\n"),
							footer: `${chapters.length} chapters total`,
						}),
					],
				});
			},
		},
		{
			name: "meaning",
			description: "Shows the meaning/analysis of the current track (via NodeLink).",
			options: [{ name: "language", description: "Optional language code (e.g. es, en).", type: "string" }],
			async run(interaction, client) {
				const snapshot = requireMusicPlayer(client, inGuild(interaction).id);
				const rawLang = interaction.options.getString("language")?.trim();
				const lang = rawLang !== undefined && rawLang.length > 0 ? rawLang : readerLanguage(interaction);
				const meaning = await requireMusicEngine(client).loadMeaning(snapshot.guildId, lang);
				if (meaning === null) {
					throw new UserFacingError("No meaning/analysis is available for the current track on this node.");
				}
				await reply(interaction, {
					embeds: [
						embed({
							category: "music",
							title: `${emojiText("lyrics")} ${snapshot.current?.title ?? "Track meaning"}`,
							description: meaning.slice(0, 4_000),
						}),
					],
				});
			},
		},
		{
			name: "mix",
			description: "Overlays ambient/background audio on top of the current track.",
			options: [
				{
					name: "action",
					description: "What to do with audio mixes.",
					type: "string",
					required: true,
					choices: [
						{ name: "add", value: "add" },
						{ name: "list", value: "list" },
						{ name: "remove", value: "remove" },
					],
				},
				{ name: "query", description: "Track name or URL (for add).", type: "string" },
				{ name: "volume", description: "Mix volume 0-100 (for add).", type: "integer", min: 0, max: 100 },
				{ name: "id", description: "Mix ID (for remove).", type: "string" },
			],
			async run(interaction, client) {
				const snapshot = playerOf(interaction, client);
				const engine = requireMusicEngine(client);
				const action = interaction.options.getString("action", true);
				if (action === "list") {
					const mixes = await engine.getMixes(snapshot.guildId);
					await reply(interaction, {
						embeds: [
							embed({
								category: "music",
								title: `${emojiText("equalizer")} Active audio mixes`,
								description:
									mixes.length === 0
										? "No active mixes."
										: mixes
												.map((m, idx) => {
													const rec = m as { id?: string; volume?: number; track?: { title?: string } };
													return `${idx + 1}. \`${rec.id ?? "?"}\` — ${rec.track?.title ?? "Mix"} (${rec.volume ?? 100}%)`;
												})
												.join("\n"),
							}),
						],
					});
					return;
				}
				if (action === "remove") {
					const id = interaction.options.getString("id")?.trim();
					if (!id) throw new UserFacingError("Provide the mix `id` to remove.");
					await engine.removeMix(snapshot.guildId, id);
					await reply(interaction, { content: `${emojiText("successMotion")} Removed mix \`${id}\`.` });
					return;
				}
				const query = interaction.options.getString("query")?.trim();
				if (!query) throw new UserFacingError("Provide a `query` to mix.");
				const volume = interaction.options.getInteger("volume") ?? 35;
				await engine.addMix(snapshot.guildId, query, volume, interaction.user.id);
				await reply(interaction, { content: `${emojiText("equalizer")} Added mix **${query}** at **${volume}%**.` });
			},
		},
		{
			name: "sponsorblock",
			description: "Turns automatic SponsorBlock segment skipping on or off for this server.",
			permissions: [PermissionFlagsBits.ManageGuild],
			options: [{ name: "enabled", description: "Enable or disable SponsorBlock.", type: "boolean", required: true }],
			async run(interaction) {
				const guild = inGuild(interaction);
				const sponsorBlock = interaction.options.getBoolean("enabled", true);
				await applyMusicSettings(guild.id, { sponsorBlock }, interaction.user.id);
				await reply(interaction, {
					content: `${emojiText(sponsorBlock ? "successMotion" : "error")} SponsorBlock auto-skip is now **${sponsorBlock ? "enabled" : "disabled"}**.`,
				});
			},
		},
		{
			name: "normalize",
			description: "Turns loudness normalization on or off for this server.",
			permissions: [PermissionFlagsBits.ManageGuild],
			options: [
				{ name: "enabled", description: "Enable or disable loudness normalizer.", type: "boolean", required: true },
			],
			async run(interaction, client) {
				const guild = inGuild(interaction);
				const loudnessNormalizer = interaction.options.getBoolean("enabled", true);
				await applyMusicSettings(guild.id, { loudnessNormalizer }, interaction.user.id);
				await client.musicEngine?.setLoudnessNormalizer(guild.id, loudnessNormalizer).catch(() => undefined);
				await reply(interaction, {
					content: `${emojiText(loudnessNormalizer ? "successMotion" : "error")} Loudness normalizer is now **${loudnessNormalizer ? "enabled" : "disabled"}**.`,
				});
			},
		},
		{
			name: "fading",
			description: "Turns smooth track fading on or off for this server.",
			permissions: [PermissionFlagsBits.ManageGuild],
			options: [{ name: "enabled", description: "Enable or disable smooth fading.", type: "boolean", required: true }],
			async run(interaction, client) {
				const guild = inGuild(interaction);
				const fadingEnabled = interaction.options.getBoolean("enabled", true);
				await applyMusicSettings(guild.id, { fadingEnabled }, interaction.user.id);
				await client.musicEngine?.setFading(guild.id, fadingEnabled).catch(() => undefined);
				await reply(interaction, {
					content: `${emojiText(fadingEnabled ? "successMotion" : "error")} Smooth track fading is now **${fadingEnabled ? "enabled" : "disabled"}**.`,
				});
			},
		},
	],
});
