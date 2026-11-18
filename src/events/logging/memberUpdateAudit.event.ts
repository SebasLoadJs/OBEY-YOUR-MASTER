import { Events, type GuildMember, type PartialGuildMember } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildMemberUpdate,
	async run(client: TestifyClient, before: GuildMember | PartialGuildMember, after: GuildMember) {
		const changes: string[] = [];
		if (before.nickname !== after.nickname) {
			changes.push(`Nickname: \`${before.nickname ?? "(none)"}\` → \`${after.nickname ?? "(none)"}\``);
		}
		const addedRoles = after.roles.cache.filter((role) => !before.roles.cache.has(role.id));
		const removedRoles = before.roles.cache.filter((role) => !after.roles.cache.has(role.id));
		if (addedRoles.size > 0) changes.push(`Added roles: ${addedRoles.map((r) => `${r}`).join(", ")}`);
		if (removedRoles.size > 0) changes.push(`Removed roles: ${removedRoles.map((r) => `${r}`).join(", ")}`);
		if (changes.length === 0) return;

		await writeAuditLog(client, after.guild, {
			event: "memberUpdate",
			title: "Member updated",
			tone: "updated",
			fields: [
				{ name: "Member", value: `${after.user} (\`${after.user.tag}\`)`, inline: true },
				{ name: "Changes", value: changes.join("\n").slice(0, 1024), inline: false },
			],
		});
	},
});
