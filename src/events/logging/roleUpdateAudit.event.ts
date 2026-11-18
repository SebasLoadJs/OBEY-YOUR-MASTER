import { Events, type Role } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildRoleUpdate,
	async run(client: TestifyClient, before: Role, after: Role) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`Name: \`${before.name}\` → \`${after.name}\``);
		if (before.hexColor !== after.hexColor) changes.push(`Colour: \`${before.hexColor}\` → \`${after.hexColor}\``);
		if (before.hoist !== after.hoist) changes.push(`Hoisted: \`${String(before.hoist)}\` → \`${String(after.hoist)}\``);
		if (before.permissions.bitfield !== after.permissions.bitfield) changes.push("Permissions updated");
		if (changes.length === 0) return;

		await writeAuditLog(client, after.guild, {
			event: "roleUpdate",
			title: "Role updated",
			tone: "updated",
			fields: [
				{ name: "Role", value: `${after} (\`${after.name}\`)`, inline: true },
				{ name: "Changes", value: changes.join("\n").slice(0, 1024), inline: false },
			],
		});
	},
});
