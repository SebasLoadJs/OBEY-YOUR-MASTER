import { Events, type Guild } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildUpdate,
	async run(client: TestifyClient, before: Guild, after: Guild) {
		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`**Nombre:** \`${before.name}\` → \`${after.name}\``);
		if (before.icon !== after.icon) changes.push("**Ícono:** actualizado");
		if (before.verificationLevel !== after.verificationLevel) changes.push("**Nivel de verificación:** actualizado");
		if (changes.length === 0) return;

		const guildIcon = after.iconURL({ size: 128 });
		await writeAuditLog(client, after, {
			event: "guildUpdate",
			icon: emojiText("settings"),
			title: "Servidor actualizado",
			tone: "updated",
			author: {
				name: after.name,
				...(guildIcon ? { iconURL: guildIcon } : {}),
			},
			description: changes.join("\n"),
			footerText: `ID: ${after.id}`,
		});
	},
});
