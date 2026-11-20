import { type AnyThreadChannel, Events } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ThreadUpdate,
	async run(client: TestifyClient, before: AnyThreadChannel, after: AnyThreadChannel) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`**Nombre:** \`${before.name}\` → \`${after.name}\``);
		if (before.archived !== after.archived) {
			changes.push(`**Archivado:** \`${before.archived ? "Sí" : "No"}\` → \`${after.archived ? "Sí" : "No"}\``);
		}
		if (before.locked !== after.locked) {
			changes.push(`**Bloqueado:** \`${before.locked ? "Sí" : "No"}\` → \`${after.locked ? "Sí" : "No"}\``);
		}
		if (changes.length === 0) return;

		const guildIcon = after.guild.iconURL({ size: 128 });
		await writeAuditLog(client, after.guild, {
			event: "threadUpdate",
			...(after.parent ? { sourceChannel: after.parent } : {}),
			icon: emojiText("channel"),
			title: "Hilo actualizado",
			tone: "updated",
			author: {
				name: after.guild.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: [`El hilo ${after} (\`${after.name}\`) fue modificado:`, "", changes.join("\n")].join("\n"),
			footerText: `ID: ${after.id}`,
		});
	},
});
