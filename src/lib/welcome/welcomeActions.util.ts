import { type AttachmentBuilder, type EmbedBuilder, type GuildMember } from "discord.js";
import { type WelcomeSettings } from "@database/models/welcome.schema";
import { renderWelcomeCard } from "@lib/canvas/welcomeCard.util";
import { embed } from "@lib/discord/embeds.util";
import { type WelcomeConfig } from "@lib/welcome/welcome.types";
import { fillTemplate } from "@lib/welcome/welcome.util";

/** The greeting, built once for the join event, the Preview button and `/welcome test`. */

export interface Greeting {
	content?: string;
	embeds?: EmbedBuilder[];
	files?: AttachmentBuilder[];
	allowedMentions: { users: string[] };
}

export async function greetingFor(
	member: GuildMember,
	config: Pick<WelcomeConfig, "message" | "style">,
	settings: Pick<WelcomeSettings, "background"> | null,
): Promise<Greeting> {
	const message = fillTemplate(config.message, {
		mention: `<@${member.id}>`,
		username: member.user.username,
		serverName: member.guild.name,
		memberCount: member.guild.memberCount,
	});

	// Only the member being greeted is ever pinged, whatever the template says.
	const allowedMentions = { users: [member.id] };

	if (config.style === "text") return { content: message, allowedMentions };

	if (config.style === "embed") {
		const avatarUrl = member.user.displayAvatarURL({ size: 256 });
		const createdUnix = Math.floor(member.user.createdTimestamp / 1000);
		return {
			embeds: [
				embed({
					category: "community",
					author: { name: member.displayName, iconURL: avatarUrl },
					title: `¡Bienvenido/a a ${member.guild.name}!`,
					description: message,
					fields: [
						{ name: "Miembro", value: `\`#${String(member.guild.memberCount)}\``, inline: true },
						{ name: "Cuenta creada", value: `<t:${String(createdUnix)}:R>`, inline: true },
					],
					thumbnail: avatarUrl,
					footer: `${member.guild.name} · ID: ${member.id}`,
				}),
			],
			content: `<@${member.id}>`,
			allowedMentions,
		};
	}

	const card = await renderWelcomeCard({
		displayName: member.displayName,
		avatarUrl: member.user.displayAvatarURL({ extension: "png", size: 256 }),
		serverName: member.guild.name,
		memberCount: member.guild.memberCount,
		background: settings?.background?.data ?? null,
		accountCreatedAt: member.user.createdTimestamp,
		...(member.joinedTimestamp !== null ? { joinedAt: member.joinedTimestamp } : {}),
	});

	return { content: message, files: [card], allowedMentions };
}
