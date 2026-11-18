import { Events, type Guild } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildUpdate,
	async run(client: TestifyClient, before: Guild, after: Guild) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`Name: \`${before.name}\` → \`${after.name}\``);
		if (before.icon !== after.icon) changes.push("Server icon updated");
		if (before.verificationLevel !== after.verificationLevel) changes.push("Verification level updated");
		if (changes.length === 0) return;

		await writeAuditLog(client, after, {
			event: "guildUpdate",
			title: "Server updated",
			tone: "updated",
			fields: [{ name: "Changes", value: changes.join("\n").slice(0, 1024), inline: false }],
		});
	},
});
