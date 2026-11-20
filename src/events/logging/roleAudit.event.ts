import { Events, type Role } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildRoleCreate,
	async run(client: TestifyClient, role: Role) {
		const guildIcon = role.guild.iconURL({ size: 128 });
		await writeAuditLog(client, role.guild, {
			event: "roleCreate",
			icon: emojiText("roles"),
			title: "Rol creado",
			tone: "created",
			author: {
				name: role.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [`Se creó el rol ${role} (\`${role.name}\`)`, "", `**Color:** \`${role.hexColor}\``].join("\n"),
			footerText: `ID: ${role.id}`,
		});
	},
});
