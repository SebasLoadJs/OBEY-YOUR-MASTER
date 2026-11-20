import { Events, type Message, type PartialMessage } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { truncate } from "@lib/format";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.MessageDelete,
	async run(client: TestifyClient, message: Message | PartialMessage) {
		if (!message.guild || message.author?.bot === true) return;
		if (message.channel.isDMBased()) return;

		const authorName = message.author?.username ?? "Usuario desconocido";
		const content = truncate(message.content?.trim() ? message.content : "*Mensaje no en caché*", 1_000);

		await writeAuditLog(client, message.guild, {
			event: "messageDelete",
			sourceChannel: message.channel,
			icon: emojiText("close"),
			title: "Mensaje eliminado",
			tone: "deleted",
			...(message.author
				? {
						author: {
							name: authorName,
							iconURL: message.author.displayAvatarURL({ size: 128 }),
						},
					}
				: {}),
			description: [
				`${message.author ?? "**Usuario desconocido**"} eliminó un mensaje en <#${message.channelId}>`,
				"",
				`>>> ${content}`,
			].join("\n"),
			footerText: `ID: ${message.author?.id ?? message.id}`,
		});
	},
});
