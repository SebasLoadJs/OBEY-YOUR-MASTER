import { Events, type GuildBan } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildBanAdd,
	async run(client: TestifyClient, ban: GuildBan) {
		await writeAuditLog(client, ban.guild, {
			event: "banAdd",
			icon: emojiText("ban"),
			title: "Miembro baneado",
			tone: "moderated",
			author: {
				name: ban.user.username,
				iconURL: ban.user.displayAvatarURL({ size: 128 }),
			},
			description: [
				`${ban.user} fue baneado del servidor`,
				"",
				`**Motivo:** ${ban.reason ?? "Sin motivo especificado"}`,
			].join("\n"),
			thumbnail: ban.user.displayAvatarURL({ size: 256 }),
			footerText: `ID: ${ban.user.id}`,
		});
	},
});
