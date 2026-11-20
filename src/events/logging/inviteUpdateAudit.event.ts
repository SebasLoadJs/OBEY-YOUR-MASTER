import { Events, Guild, type Invite } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.InviteCreate,
	async run(client: TestifyClient, invite: Invite) {
		if (!(invite.guild instanceof Guild)) return;

		const lines = [`Se creó la invitación \`${invite.code}\``];
		if (invite.channel) lines.push(`**Canal:** ${invite.channel}`);
		if (invite.inviter) lines.push(`**Creada por:** ${invite.inviter}`);
		if (invite.maxUses) lines.push(`**Usos máximos:** \`${String(invite.maxUses)}\``);

		await writeAuditLog(client, invite.guild, {
			event: "inviteUpdate",
			...(invite.channel && !invite.channel.isDMBased() ? { sourceChannel: invite.channel } : {}),
			icon: emojiText("new"),
			title: "Invitación creada",
			tone: "created",
			...(invite.inviter
				? {
						author: {
							name: invite.inviter.username,
							iconURL: invite.inviter.displayAvatarURL({ size: 128 }),
						},
					}
				: {}),
			description: lines.join("\n"),
			footerText: `Código: ${invite.code}`,
		});
	},
});
