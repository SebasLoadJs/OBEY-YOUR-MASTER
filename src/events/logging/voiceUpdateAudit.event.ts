import { Events, type VoiceState } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.VoiceStateUpdate,
	async run(client: TestifyClient, before: VoiceState, after: VoiceState) {
		if (before.channelId === after.channelId) return;
		const member = after.member ?? before.member;
		if (!member) return;

		const action =
			before.channelId === null
				? `Joined ${after.channel}`
				: after.channelId === null
					? `Left ${before.channel}`
					: `Moved ${before.channel} → ${after.channel}`;

		const sourceChannel = after.channel ?? before.channel;

		await writeAuditLog(client, after.guild, {
			event: "voiceUpdate",
			...(sourceChannel ? { sourceChannel } : {}),
			title: "Voice activity",
			tone: before.channelId === null ? "created" : after.channelId === null ? "removed" : "edited",
			fields: [
				{ name: "Member", value: `${member.user} (\`${member.user.tag}\`)`, inline: true },
				{ name: "Action", value: action, inline: true },
			],
		});
	},
});
