import { Events, Guild, type Invite } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.InviteCreate,
	async run(client: TestifyClient, invite: Invite) {
		if (!(invite.guild instanceof Guild)) return;

		await writeAuditLog(client, invite.guild, {
			event: "inviteUpdate",
			...(invite.channel && !invite.channel.isDMBased() ? { sourceChannel: invite.channel } : {}),
			title: "Invite created",
			tone: "created",
			fields: [
				{ name: "Code", value: `\`${invite.code}\``, inline: true },
				...(invite.inviter ? [{ name: "Created by", value: `${invite.inviter}`, inline: true }] : []),
				...(invite.channel ? [{ name: "Channel", value: `${invite.channel}`, inline: true }] : []),
			],
		});
	},
});
