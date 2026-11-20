import { ChannelType, Events, type NonThreadGuildBasedChannel } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ChannelCreate,
	async run(client: TestifyClient, channel: NonThreadGuildBasedChannel) {
		const guildIcon = channel.guild.iconURL({ size: 128 });
		await writeAuditLog(client, channel.guild, {
			event: "channelCreate",
			sourceChannel: channel,
			icon: emojiText("channel"),
			title: "Canal creado",
			tone: "created",
			author: {
				name: channel.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [
				`Se creó el canal ${channel} (\`${channel.name}\`)`,
				"",
				`**Tipo:** \`${ChannelType[channel.type]}\``,
			].join("\n"),
			footerText: `ID: ${channel.id}`,
		});
	},
});
