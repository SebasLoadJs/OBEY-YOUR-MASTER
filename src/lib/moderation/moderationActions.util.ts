import { type EmbedBuilder, type Guild, type GuildMember, type User } from "discord.js";
import { strings } from "@config/strings";
import { theme } from "@config/theme";
import { asMember, type CommandInput } from "@core/command";
import { UserFacingError } from "@core/errors";
import { embed } from "@lib/discord/embeds.util";
import { formatDurationLong } from "@lib/format/format.util";
import { type MemberBlock } from "@testify/shared";

/** Why this moderator may not act on this target, as a code, or null; every surface asks here. */
export function moderationBlock(moderator: GuildMember, target: GuildMember, botId?: string): MemberBlock | null {
	const guild = target.guild;

	if (target.id === moderator.id) return "you";
	// The id is passed rather than read off `members.me`, which is null when the bot's own member is uncached.
	if (target.id === (botId ?? guild.members.me?.id)) return "bot";
	if (target.id === guild.ownerId) return "owner";

	if (moderator.id !== guild.ownerId && moderator.roles.highest.position <= target.roles.highest.position) {
		return "outranked";
	}

	const me = guild.members.me;
	if (me && me.roles.highest.position <= target.roles.highest.position) return "botOutranked";

	return null;
}

const BLOCK_TEXT: Record<MemberBlock, string> = {
	you: strings.moderation.selfTarget,
	bot: strings.moderation.botTarget,
	owner: "You cannot moderate the server owner.",
	outranked: strings.moderation.hierarchyUser,
	botOutranked: strings.moderation.hierarchyBot,
	notMember: "Only somebody in this server can moderate its members.",
};

export function blockText(block: MemberBlock): string {
	return BLOCK_TEXT[block];
}

export function moderationProblem(moderator: GuildMember, target: GuildMember, botId?: string): string | null {
	const block = moderationBlock(moderator, target, botId);
	return block === null ? null : BLOCK_TEXT[block];
}

export function assertModeratable(ctx: CommandInput, target: GuildMember): void {
	const problem = moderationProblem(asMember(ctx), target, ctx.client.user?.id);
	if (problem !== null) throw new UserFacingError(problem);
}

/** Best-effort DM to the target. */
export async function notifyTarget(user: User, builder: EmbedBuilder): Promise<boolean> {
	try {
		await user.send({ embeds: [builder] });
		return true;
	} catch {
		return false;
	}
}

export function actionEmbed(options: {
	action: string;
	emoji: string;
	guild: Guild;
	target: User;
	moderator: User;
	reason: string;
	extra?: { name: string; value: string; inline?: boolean }[];
}): EmbedBuilder {
	const targetAvatar =
		typeof options.target.displayAvatarURL === "function" ? options.target.displayAvatarURL({ size: 128 }) : undefined;

	return embed({
		category: "moderation",
		title: `${options.emoji} ${options.action}`,
		author: {
			name: options.target.username,
			...(targetAvatar ? { iconURL: targetAvatar } : {}),
		},
		fields: [
			{ name: "Usuario", value: `${options.target} (\`${options.target.id}\`)`, inline: true },
			{ name: "Moderador", value: `${options.moderator}`, inline: true },
			{ name: "Motivo", value: options.reason },
			...(options.extra ?? []),
		],
		...(targetAvatar ? { thumbnail: targetAvatar } : {}),
		footer: `${options.guild.name} · ID: ${options.target.id}`,
	});
}

/** What `/mute` and the Time out action answer with. */
export function timedOutEmbed(options: {
	guild: Guild;
	target: User;
	moderator: User;
	reason: string;
	durationMs: number;
	notified: boolean;
}): EmbedBuilder {
	const endsUnix = Math.floor((Date.now() + Math.max(0, options.durationMs)) / 1000);
	return actionEmbed({
		action: "Miembro silenciado",
		emoji: theme.emoji.moderation,
		guild: options.guild,
		target: options.target,
		moderator: options.moderator,
		reason: options.reason,
		extra: [
			{
				name: "Duración",
				value: `\`${formatDurationLong(options.durationMs)}\` (<t:${String(endsUnix)}:R>)`,
				inline: true,
			},
			{ name: "Notificado por DM", value: options.notified ? "Sí" : "No", inline: true },
		],
	});
}

export function dmEmbed(options: {
	action: string;
	emoji: string;
	guild: Guild;
	moderator: Pick<User, "username">;
	reason: string;
	extra?: { name: string; value: string; inline?: boolean }[];
}): EmbedBuilder {
	const guildIcon = typeof options.guild.iconURL === "function" ? options.guild.iconURL({ size: 128 }) : null;
	return embed({
		category: "moderation",
		title: `${options.emoji} Has recibido una sanción: ${options.action}`,
		...(guildIcon ? { author: { name: options.guild.name, iconURL: guildIcon } } : {}),
		fields: [
			{ name: "Servidor", value: options.guild.name, inline: true },
			{ name: "Moderador", value: options.moderator.username, inline: true },
			{ name: "Motivo", value: options.reason },
			...(options.extra ?? []),
		],
		footer: options.guild.name,
	});
}
