import { ChannelType, type DMChannel, Events, type GuildChannel } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ChannelDelete,
	async run(client: TestifyClient, channel: DMChannel | GuildChannel) {
		if (!("guild" in channel)) return;

		const guildIcon = channel.guild.iconURL({ size: 128 });
		await writeAuditLog(client, channel.guild, {
			event: "channelDelete",
			sourceChannel: channel,
			icon: "🗑️",
			title: "Canal eliminado",
			tone: "deleted",
			author: {
				name: channel.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [`Se eliminó el canal \`#${channel.name}\``, "", `**Tipo:** \`${ChannelType[channel.type]}\``].join(
				"\n",
			),
			footerText: `ID: ${channel.id}`,
		});
	},
});
