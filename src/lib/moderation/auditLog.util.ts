import {
	type APIEmbedField,
	type ColorResolvable,
	type Guild,
	type GuildBasedChannel,
	type GuildChannel,
} from "discord.js";
import { theme } from "@config/theme";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { getAuditLogConfig } from "@database/repositories/auditLogRepository";
import { embed } from "@lib/discord/embeds.util";
import { auditAudienceFits } from "@lib/moderation/auditAudience.util";
import { AUDIT_EVENTS, AUDIT_EVENT_CATEGORY, type AuditEvent } from "@testify/shared";

/** The event list lives in `@testify/shared`, so the dashboard's checklist and this dispatch cannot drift. */
export { AUDIT_EVENTS, type AuditEvent };

/** The log's colour language: green appeared, red went, amber changed, dark red a moderator acted. */
const TONES = {
	created: theme.colours.success,
	restored: theme.colours.success,
	updated: theme.colours.warning,
	deleted: theme.colours.error,
	left: theme.colours.notice,
	moderated: theme.colours.severe,
} satisfies Record<string, ColorResolvable>;

type AuditTone = keyof typeof TONES;

interface AuditEntry {
	event: AuditEvent;
	title: string;
	icon?: string;
	description?: string;
	fields?: APIEmbedField[];
	tone?: AuditTone;
	thumbnail?: string;
	author?: { name: string; iconURL?: string };
	footerText?: string;
	sourceChannel?: GuildBasedChannel | GuildChannel;
}

function isEnabled(enabled: string[], event: AuditEvent): boolean {
	return enabled.includes("all") || enabled.includes(event);
}

/** Posts one audit entry, silently doing nothing when the guild has not opted in. */
export async function writeAuditLog(client: TestifyClient, guild: Guild, entry: AuditEntry): Promise<void> {
	try {
		const config = await getAuditLogConfig(guild.id);
		if (!config || !isEnabled(config.enabledLogs, entry.event)) return;
		const category = AUDIT_EVENT_CATEGORY[entry.event];
		const route = config.channelIds?.[category];
		if (route === null || (category === "messages" && entry.sourceChannel === undefined)) return;

		const channel = await client.channels.fetch(route ?? config.channelId).catch(() => null);
		if (!channel?.isTextBased() || !channel.isSendable() || !("guildId" in channel) || channel.guildId !== guild.id)
			return;
		const source = entry.sourceChannel?.isThread() ? entry.sourceChannel.parent : entry.sourceChannel;
		if (source && "nsfw" in source && source.nsfw && (!("nsfw" in channel) || !channel.nsfw)) return;
		if (entry.sourceChannel !== undefined && !auditAudienceFits(entry.sourceChannel, channel, guild)) return;

		const titlePrefix = entry.icon === undefined ? `${theme.emoji.auditLog} ` : entry.icon ? `${entry.icon} ` : "";

		await channel.send({
			allowedMentions: { parse: [] },
			embeds: [
				embed({
					colour: entry.tone === undefined ? theme.colours.audit : TONES[entry.tone],
					title: `${titlePrefix}${entry.title}`,
					...(entry.author !== undefined ? { author: entry.author } : {}),
					...(entry.description !== undefined ? { description: entry.description } : {}),
					...(entry.fields !== undefined ? { fields: entry.fields } : {}),
					...(entry.thumbnail !== undefined ? { thumbnail: entry.thumbnail } : {}),
					footer: entry.footerText ?? entry.event,
				}),
			],
		});
	} catch (error) {
		client.logger.warn(
			{ err: toError(error), guildId: guild.id },
			"[AUDIT_LOG] Could not write the audit log entry. Check the bot can post in the log channel.",
		);
	}
}
