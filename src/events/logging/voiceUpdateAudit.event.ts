import { Events, type VoiceState } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

const voiceJoinedAt = new Map<string, number>();

function formatStayDuration(ms: number): string {
	const totalSec = Math.max(1, Math.floor(ms / 1000));
	const hours = Math.floor(totalSec / 3600);
	const mins = Math.floor((totalSec % 3600) / 60);
	const secs = totalSec % 60;
	const parts: string[] = [];
	if (hours > 0) parts.push(`${hours}h`);
	if (mins > 0) parts.push(`${mins}m`);
	parts.push(`${secs}s`);
	return parts.join(" ");
}

export default defineEvent({
	name: Events.VoiceStateUpdate,
	async run(client: TestifyClient, before: VoiceState, after: VoiceState) {
		if (before.channelId === after.channelId) return;
		const member = after.member ?? before.member;
		if (!member) return;

		const key = `${after.guild.id}:${member.id}`;
		const joinedAt = voiceJoinedAt.get(key);
		const now = Date.now();

		let title: string;
		let icon: string;
		let description: string;
		let tone: "created" | "left" | "updated";

		if (before.channelId === null && after.channel) {
			voiceJoinedAt.set(key, now);
			title = "Canal unido";
			icon = "🔊";
			tone = "created";
			description = `${member.user} se unió al canal de voz ${after.channel}`;
		} else if (after.channelId === null && before.channel) {
			voiceJoinedAt.delete(key);
			title = "Canal abandonado";
			icon = "🔇";
			tone = "left";
			const lines = [`${member.user} abandonó el canal de voz ${before.channel}`];
			if (joinedAt !== undefined) {
				const unix = Math.floor(joinedAt / 1000);
				lines.push(`**Unido:** <t:${unix}:R> · \`${formatStayDuration(now - joinedAt)}\``);
			}
			description = lines.join("\n\n");
		} else {
			voiceJoinedAt.set(key, now);
			title = "Canal cambiado";
			icon = "🔁";
			tone = "updated";
			const lines = [`${member.user} cambió de ${before.channel} → ${after.channel}`];
			if (joinedAt !== undefined) {
				const unix = Math.floor(joinedAt / 1000);
				lines.push(`**En canal anterior:** <t:${unix}:R> · \`${formatStayDuration(now - joinedAt)}\``);
			}
			description = lines.join("\n\n");
		}

		const sourceChannel = after.channel ?? before.channel;

		await writeAuditLog(client, after.guild, {
			event: "voiceUpdate",
			...(sourceChannel ? { sourceChannel } : {}),
			icon,
			title,
			tone,
			author: {
				name: member.user.username,
				iconURL: member.user.displayAvatarURL({ size: 128 }),
			},
			description,
			footerText: `ID: ${member.id}`,
		});
	},
});
