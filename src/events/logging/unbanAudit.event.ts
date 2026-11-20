import { Events, type GuildBan } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.GuildBanRemove,
	async run(client: TestifyClient, ban: GuildBan) {
		await writeAuditLog(client, ban.guild, {
			event: "banRemove",
			icon: emojiText("unlock"),
			title: "Baneo revocado",
			tone: "restored",
			author: {
				name: ban.user.username,
				iconURL: ban.user.displayAvatarURL({ size: 128 }),
			},
			description: `${ban.user} fue desbaneado del servidor`,
			thumbnail: ban.user.displayAvatarURL({ size: 256 }),
			footerText: `ID: ${ban.user.id}`,
		});
	},
});
