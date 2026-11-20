import { Events, type GuildMember, type PartialGuildMember } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildMemberUpdate,
	async run(client: TestifyClient, before: GuildMember | PartialGuildMember, after: GuildMember) {
		const changes: string[] = [];
		if (before.nickname !== after.nickname) {
			changes.push(`**Apodo:** \`${before.nickname ?? "Ninguno"}\` → \`${after.nickname ?? "Ninguno"}\``);
		}
		const addedRoles = after.roles.cache.filter((role) => !before.roles.cache.has(role.id));
		const removedRoles = before.roles.cache.filter((role) => !after.roles.cache.has(role.id));
		if (addedRoles.size > 0) changes.push(`**Roles añadidos:** ${addedRoles.map((r) => `${r}`).join(", ")}`);
		if (removedRoles.size > 0) changes.push(`**Roles quitados:** ${removedRoles.map((r) => `${r}`).join(", ")}`);
		if (changes.length === 0) return;

		await writeAuditLog(client, after.guild, {
			event: "memberUpdate",
			icon: emojiText("artist"),
			title: "Miembro actualizado",
			tone: "updated",
			author: {
				name: after.user.username,
				iconURL: after.user.displayAvatarURL({ size: 128 }),
			},
			description: [`${after.user} tuvo cambios en su perfil o roles:`, "", changes.join("\n")].join("\n"),
			footerText: `ID: ${after.id}`,
		});
	},
});
