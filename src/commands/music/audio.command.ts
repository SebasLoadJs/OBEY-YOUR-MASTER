import { ButtonStyle } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { defineCommand, inGuild } from "@core/command";
import { button, container, containerMessage, divider, reply, row, text } from "@lib/discord";
import { MUSIC_ID, readMusicSettings, requireMusicPlayer } from "@lib/music";

export default defineCommand({
	name: "audio",
	description: "Opens a simple 1-click panel for speed, chapters, song meaning, and NyxLink tools.",
	category: "music",
	guildOnly: true,
	private: true,
	async run(interaction, client) {
		const guild = inGuild(interaction);
		const snapshot = requireMusicPlayer(client, guild.id);
		const settings = await readMusicSettings(guild.id);
		const ownerId = interaction.user.id;

		const message = containerMessage(
			container({
				category: "music",
				parts: [
					text(`## ${emojiText("equalizer")} Audio tools\n**${snapshot.current?.title ?? "Active player"}**`),
					text(
						`-# SponsorBlock: **${settings.sponsorBlock ? "On" : "Off"}** · Normalizer: **${settings.loudnessNormalizer ? "On" : "Off"}** · Fading: **${settings.fadingEnabled ? "On" : "Off"}** · Crossfade: **${settings.crossfadeEnabled ? "On" : "Off"}** (edit in \`/music system\`)`,
					),
					divider(),
					row(
						button({
							id: `${MUSIC_ID}:speed-slow:${ownerId}`,
							label: "0.85x",
							emoji: emojiComponent("rewind"),
							style: ButtonStyle.Secondary,
						}),
						button({
							id: `${MUSIC_ID}:speed-normal:${ownerId}`,
							label: "1.0x Normal",
							emoji: emojiComponent("play"),
							style: ButtonStyle.Primary,
						}),
						button({
							id: `${MUSIC_ID}:speed-fast:${ownerId}`,
							label: "1.25x",
							emoji: emojiComponent("forward"),
							style: ButtonStyle.Secondary,
						}),
					),
					row(
						button({
							id: `${MUSIC_ID}:chapters:${ownerId}`,
							label: "Chapters",
							emoji: emojiComponent("music"),
							style: ButtonStyle.Secondary,
						}),
						button({
							id: `${MUSIC_ID}:meaning:${ownerId}`,
							label: "Meaning",
							emoji: emojiComponent("lyrics"),
							style: ButtonStyle.Secondary,
						}),
						button({
							id: `${MUSIC_ID}:filter:clear:${ownerId}`,
							label: "Clear FX",
							emoji: emojiComponent("close"),
							style: ButtonStyle.Danger,
						}),
					),
				],
			}),
		);

		await reply(interaction, message);
	},
});
