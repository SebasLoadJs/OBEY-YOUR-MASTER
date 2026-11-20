import { Events, type Role } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildRoleDelete,
	async run(client: TestifyClient, role: Role) {
		const guildIcon = role.guild.iconURL({ size: 128 });
		await writeAuditLog(client, role.guild, {
			event: "roleDelete",
			icon: emojiText("close"),
			title: "Rol eliminado",
			tone: "deleted",
			author: {
				name: role.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [
				`Se eliminó el rol \`${role.name}\``,
				"",
				`**Miembros afectados:** \`${String(role.members.size)}\``,
			].join("\n"),
			footerText: `ID: ${role.id}`,
		});
	},
});
