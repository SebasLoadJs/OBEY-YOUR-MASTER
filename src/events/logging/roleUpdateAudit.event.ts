import { Events, type Role } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildRoleUpdate,
	async run(client: TestifyClient, before: Role, after: Role) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`**Nombre:** \`${before.name}\` → \`${after.name}\``);
		if (before.hexColor !== after.hexColor) changes.push(`**Color:** \`${before.hexColor}\` → \`${after.hexColor}\``);
		if (before.hoist !== after.hoist) {
			changes.push(`**Separado en lista:** \`${before.hoist ? "Sí" : "No"}\` → \`${after.hoist ? "Sí" : "No"}\``);
		}
		if (before.permissions.bitfield !== after.permissions.bitfield) changes.push("**Permisos:** modificados");
		if (changes.length === 0) return;

		const guildIcon = after.guild.iconURL({ size: 128 });
		await writeAuditLog(client, after.guild, {
			event: "roleUpdate",
			icon: emojiText("roles"),
			title: "Rol actualizado",
			tone: "updated",
			author: {
				name: after.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [`El rol ${after} (\`${after.name}\`) fue modificado:`, "", changes.join("\n")].join("\n"),
			footerText: `ID: ${after.id}`,
		});
	},
});
