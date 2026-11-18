import { Events, type GuildEmoji } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildEmojiUpdate,
	async run(client: TestifyClient, before: GuildEmoji, after: GuildEmoji) {
		if (before.name === after.name) return;

		await writeAuditLog(client, after.guild, {
			event: "emojiUpdate",
			title: "Emoji updated",
			tone: "edited",
			fields: [
				{ name: "Before", value: `\`${before.name ?? "(unknown)"}\``, inline: true },
				{ name: "After", value: `\`${after.name ?? "(unknown)"}\``, inline: true },
			],
		});
	},
});
