import { ChannelType, type DMChannel, Events, type NonThreadGuildBasedChannel } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ChannelUpdate,
	async run(
		client: TestifyClient,
		before: DMChannel | NonThreadGuildBasedChannel,
		after: DMChannel | NonThreadGuildBasedChannel,
	) {
		if (after.isDMBased() || before.isDMBased()) return;

		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`**Nombre:** \`${before.name}\` → \`${after.name}\``);
		if ("nsfw" in before && "nsfw" in after && before.nsfw !== after.nsfw) {
			changes.push(`**NSFW:** \`${before.nsfw ? "Sí" : "No"}\` → \`${after.nsfw ? "Sí" : "No"}\``);
		}
		if ("topic" in before && "topic" in after && before.topic !== after.topic) {
			changes.push("**Tema:** actualizado");
		}
		if (changes.length === 0) return;

		const guildIcon = after.guild.iconURL({ size: 128 });
		await writeAuditLog(client, after.guild, {
			event: "channelUpdate",
			sourceChannel: after,
			icon: emojiText("settings"),
			title: "Canal actualizado",
			tone: "updated",
			author: {
				name: after.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [
				`El canal ${after} (\`${after.name}\`) · \`${ChannelType[after.type]}\` fue modificado:`,
				"",
				changes.join("\n"),
			].join("\n"),
			footerText: `ID: ${after.id}`,
		});
	},
});
