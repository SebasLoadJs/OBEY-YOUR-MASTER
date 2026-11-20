import { randomInt } from "node:crypto";
import { LEVELLING } from "@config/constants";
import { theme } from "@config/theme";
import { defineMessageHandler } from "@core/message";
import { awardXp, getLevelSettings } from "@database/repositories/levelRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { container, containerMessage, sectionWithThumbnail } from "@lib/discord";
import { formatNumber } from "@lib/format";
import { applyLevelRewards, earnsXp, multiplierFor, normaliseSettings } from "@lib/levelling";
import { atRate } from "@testify/shared";

export default defineMessageHandler({
	name: "levelling",
	order: 40,
	async run(message, client) {
		if (!message.guild || message.member === null) return;

		const config = normaliseSettings(await getLevelSettings(message.guild.id));
		const roleIds = [...message.member.roles.cache.keys()];
		if (!earnsXp(config, message.channelId, roleIds)) return;

		const tuning = await getTuning(message.guild.id);
		const base = randomInt(LEVELLING.xpPerMessageMin, LEVELLING.xpPerMessageMax + 1) * multiplierFor(config, roleIds);
		const amount = atRate(base, tuning.xpRate);
		const result = await awardXp(message.guild.id, message.author.id, amount, tuning.xpCooldownSeconds * 1_000);
		if (!result?.levelledUp) return;

		const level = result.record.level;
		const rewards = await applyLevelRewards(message.member, config, level, client.logger);

		if (!config.announce) return;

		const target =
			config.levelUpChannelId === null
				? message.channel
				: await client.channels.fetch(config.levelUpChannelId).catch(() => null);

		if (!target?.isTextBased() || !target.isSendable()) return;

		const lines = [
			`## ${theme.emoji.confetti} ¡Subiste de nivel!`,
			`<@${message.author.id}> alcanzó el **Nivel ${String(level)}**`,
		];
		if (rewards.added.length > 0) {
			lines.push(`**Recompensa:** ${rewards.added.map((id) => `<@&${id}>`).join(", ")}`);
		}
		lines.push(`-# XP total: \`${formatNumber(result.record.xp)}\``);

		const card = containerMessage(
			container({
				category: "levelling",
				parts: [
					sectionWithThumbnail(
						lines.join("\n"),
						message.author.displayAvatarURL({ size: 128 }),
						message.author.username,
					),
				],
			}),
		);

		await target.send({
			...card,
			allowedMentions: { users: [message.author.id] },
		});
	},
});
