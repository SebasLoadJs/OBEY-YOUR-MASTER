import { PermissionFlagsBits } from "discord.js";
import { asMember, defineCommand, inGuild } from "@core/command";
import { enqueueNative, nativeMusicAutocomplete, requestedQuery, showNativePanel } from "@lib/music";

export default defineCommand({
	name: "play",
	description: "Plays a track, or adds it to the queue.",
	category: "music",
	aliases: ["p"],
	guildOnly: true,
	botPermissions: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
	options: [
		{
			name: "query",
			description: "A link to play, or something to search for.",
			type: "string",
			required: true,
			autocomplete: true,
			maxLength: 500,
		},
		{ name: "next", description: "Put it straight after the current track.", type: "boolean" },
	],

	async run(interaction, client) {
		const guild = inGuild(interaction);
		const query = interaction.options.getString("query", true);
		requestedQuery(query);
		await interaction.deferReply();
		const snapshot = await enqueueNative(client, {
			guildId: guild.id,
			member: asMember(interaction),
			textChannelId: interaction.channel?.id ?? null,
			rawQuery: query,
			requesterId: interaction.user.id,
			next: interaction.options.getBoolean("next") === true,
		});
		await showNativePanel(interaction, snapshot, snapshot.current === null ? "Added to the queue." : "Playing now.");
	},

	async autocomplete(interaction, client) {
		await nativeMusicAutocomplete(interaction, client);
	},
});
