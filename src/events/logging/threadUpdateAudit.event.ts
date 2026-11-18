import { type AnyThreadChannel, Events } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ThreadUpdate,
	async run(client: TestifyClient, before: AnyThreadChannel, after: AnyThreadChannel) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`Name: \`${before.name}\` → \`${after.name}\``);
		if (before.archived !== after.archived) {
			changes.push(`Archived: \`${String(before.archived)}\` → \`${String(after.archived)}\``);
		}
		if (before.locked !== after.locked) {
			changes.push(`Locked: \`${String(before.locked)}\` → \`${String(after.locked)}\``);
		}
		if (changes.length === 0) return;

		await writeAuditLog(client, after.guild, {
			event: "threadUpdate",
			...(after.parent ? { sourceChannel: after.parent } : {}),
			title: "Thread updated",
			tone: "updated",
			fields: [
				{ name: "Thread", value: `${after} (\`${after.name}\`)`, inline: true },
				{ name: "Changes", value: changes.join("\n").slice(0, 1024), inline: false },
			],
		});
	},
});
