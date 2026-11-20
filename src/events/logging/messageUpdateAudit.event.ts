import { Events, type Message, type PartialMessage } from "discord.js";
import { emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { truncate } from "@lib/format";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.MessageUpdate,
	async run(client: TestifyClient, before: Message | PartialMessage, after: Message | PartialMessage) {
		if (!after.guild || after.author?.bot === true) return;
		if (after.channel.isDMBased()) return;
		if (before.content === after.content) return;

		const beforeText = truncate(before.content?.trim() ? before.content : "*No en caché*", 900);
		const afterText = truncate(after.content?.trim() ? after.content : "*Vacío*", 900);

		await writeAuditLog(client, after.guild, {
			event: "messageUpdate",
			sourceChannel: after.channel,
			icon: emojiText("settings"),
			title: "Mensaje editado",
			tone: "updated",
			...(after.author
				? {
						author: {
							name: after.author.username,
							iconURL: after.author.displayAvatarURL({ size: 128 }),
						},
					}
				: {}),
			description: `${after.author ?? "**Usuario desconocido**"} editó un mensaje en <#${after.channelId}> · [Ir al mensaje](${after.url})`,
			fields: [
				{ name: "Antes", value: beforeText },
				{ name: "Después", value: afterText },
			],
			footerText: `ID: ${after.author?.id ?? after.id}`,
		});
	},
});
