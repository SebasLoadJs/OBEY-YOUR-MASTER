import { Events, type GuildEmoji } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildEmojiUpdate,
	async run(client: TestifyClient, before: GuildEmoji, after: GuildEmoji) {
		if (before.name === after.name) return;

		const guildIcon = after.guild.iconURL({ size: 128 });
		await writeAuditLog(client, after.guild, {
			event: "emojiUpdate",
			icon: emojiText("star"),
			title: "Emoji actualizado",
			tone: "updated",
			author: {
				name: after.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: `Se renombró el emoji ${after} (\`:${before.name}:\` → \`:${after.name}:\`)`,
			thumbnail: after.imageURL(),
			footerText: `ID: ${after.id}`,
		});
	},
});
