import { ChannelType, type DMChannel, Events, type NonThreadGuildBasedChannel } from "discord.js";
import { type TestifyClient } from "@core/client";
import { defineEvent } from "@core/event";
import { writeAuditLog } from "@lib/moderation";

export default defineEvent({
	name: Events.ChannelUpdate,
	async run(
		client: TestifyClient,
		before: DMChannel | NonThreadGuildBasedChannel,
		after: DMChannel | NonThreadGuildBasedChannel,
	) {
		if (after.isDMBased() || before.isDMBased()) return;

		const changes: string[] = [];
		if (before.name !== after.name) changes.push(`Name: \`${before.name}\` → \`${after.name}\``);
		if ("nsfw" in before && "nsfw" in after && before.nsfw !== after.nsfw) {
			changes.push(`NSFW: \`${String(before.nsfw)}\` → \`${String(after.nsfw)}\``);
		}
		if ("topic" in before && "topic" in after && before.topic !== after.topic) {
			changes.push("Topic updated");
		}
		if (changes.length === 0) return;

		await writeAuditLog(client, after.guild, {
			event: "channelUpdate",
			sourceChannel: after,
			title: "Channel updated",
			tone: "updated",
			fields: [
				{ name: "Channel", value: `${after} (\`${after.name}\`)`, inline: true },
				{ name: "Type", value: ChannelType[after.type], inline: true },
				{ name: "Changes", value: changes.join("\n").slice(0, 1024), inline: false },
			],
		});
	},
});
