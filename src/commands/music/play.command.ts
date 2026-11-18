import { PermissionFlagsBits } from "discord.js";
import { asMember, defineCommand, inGuild } from "@core/command";
import { readerLanguage } from "@core/language";
import {
	describeEnqueuedNotice,
	enqueueNative,
	nativeMusicAutocomplete,
	parseNativeQuery,
	requireMusicEngine,
	showCatalogExplorer,
	showNativePanel,
} from "@lib/music";

export default defineCommand({
	name: "play",
	description: "Plays a track, or opens the catalog search for tracks, albums and artists.",
	category: "music",
	aliases: ["p"],
	guildOnly: true,
	botPermissions: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
	options: [
		{
			name: "query",
			description: "Pick an autocomplete track, paste a link, or search tracks, albums & artists.",
			type: "string",
			required: true,
			autocomplete: true,
			maxLength: 500,
		},
		{ name: "next", description: "Put it straight after the current track.", type: "boolean" },
	],

	async run(interaction, client) {
		const guild = inGuild(interaction);
		const raw = interaction.options.getString("query", true).trim();
		const parsed = parseNativeQuery(raw);
		await interaction.deferReply();

		if (parsed.kind === "search") {
			await showCatalogExplorer(interaction, client, { kind: "search", query: parsed.terms });
			return;
		}

		const next = interaction.options.getBoolean("next") === true;
		const before = requireMusicEngine(client).snapshot(guild.id);
		const snapshot = await enqueueNative(client, {
			guildId: guild.id,
			member: asMember(interaction),
			textChannelId: interaction.channel?.id ?? null,
			rawQuery: raw,
			requesterId: interaction.user.id,
			next,
		});
		await showNativePanel(
			interaction,
			snapshot,
			describeEnqueuedNotice(before, snapshot, readerLanguage(interaction), { next }),
		);
	},

	async autocomplete(interaction, client) {
		await nativeMusicAutocomplete(interaction, client);
	},
});
