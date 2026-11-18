import { strings } from "@config/strings";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { MusicHistoryModel } from "@database/models/musicHistory.schema";
import { findAccount } from "@database/repositories/economyRepository";
import { getLevelStanding } from "@database/repositories/levelRepository";
import { deleteProfile, getProfile } from "@database/repositories/profileRepository";
import { renderProfileTemplate } from "@lib/canvas";
import { embed, reply, successEmbed } from "@lib/discord";
import { discordTime, progressOf } from "@lib/format";
import { type ProfileProblem, profileProblem, saveOwnProfile } from "@lib/info";
import { PROFILE_LIMITS, profileBody } from "@testify/shared";

function formatListeningDuration(totalMs: number): string {
	if (totalMs <= 0) return "0h";
	const totalMinutes = Math.floor(totalMs / 60_000);
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	if (hours > 0) return minutes > 0 ? `${String(hours)}h ${String(minutes)}m` : `${String(hours)}h`;
	return `${String(Math.max(1, totalMinutes))}m`;
}

const PROBLEM_TEXT: Record<ProfileProblem, string> = {
	profanity: strings.generic.profanity,
	birthday: "Write the birthday as a real date, `YYYY-MM-DD`, no later than today.",
};

export default defineCommand({
	name: "profile",
	description: "Views and edits your public profile.",
	category: "info",
	private: true,
	subcommands: [
		{
			name: "view",
			description: "Look at a profile.",
			options: [{ name: "user", description: "Whose profile. Defaults to you.", type: "user" }],
			async run(interaction) {
				const target = interaction.options.getUser("user") ?? interaction.user;
				const guildId = interaction.guildId;
				const [profile, standing, account, member, musicRows] = await Promise.all([
					getProfile(target.id),
					guildId !== null ? getLevelStanding(guildId, target.id).catch(() => null) : Promise.resolve(null),
					guildId !== null ? findAccount(guildId, target.id).catch(() => null) : Promise.resolve(null),
					interaction.guild !== null
						? interaction.guild.members.fetch(target.id).catch(() => null)
						: Promise.resolve(null),
					guildId !== null
						? MusicHistoryModel.find({
								guildId,
								$or: [{ requester: target.id }, { requester: target.username }, { requester: target.displayName }],
							})
								.lean()
								.catch(() => [])
						: Promise.resolve([]),
				]);

				const xpInfo = standing !== null ? progressOf(standing.xp, standing.level) : null;
				const songsPlayed = musicRows.reduce((acc, row) => acc + Math.max(1, Number(row.plays || 1)), 0);
				const totalListenMs = musicRows.reduce(
					(acc, row) => acc + Math.max(0, Number(row.length || 0)) * Math.max(1, Number(row.plays || 1)),
					0,
				);

				const badges: string[] = [];
				if (interaction.guild?.ownerId === target.id) badges.push("crown");
				if (account !== null && account.wallet + account.bank >= 5_000) badges.push("diamond");
				if (standing !== null && standing.level >= 5) badges.push("flame");
				if (profile?.favouriteGame) badges.push("gaming");
				if (songsPlayed > 0 || profile?.favouriteSong) badges.push("music");
				if (profile !== null) badges.push("star");

				const avatarUrl = target.displayAvatarURL({ extension: "png", size: 512 });
				const bio = profile?.about ?? "Miembro activo en OBEY";
				const card = await renderProfileTemplate({
					username: member?.displayName ?? target.displayName,
					handle: `@${target.username}`,
					serverName: interaction.guild?.name ?? "Direct Message",
					description: bio,
					avatarUrl,
					activity:
						member?.presence?.status === "dnd" ? "Ocupado" : member?.presence?.status === "idle" ? "Ausente" : "Activo",
					accountCreatedAt: target.createdTimestamp,
					...(member?.joinedTimestamp ? { joinedAt: member.joinedTimestamp } : {}),
					level: standing?.level ?? 0,
					currentXp: xpInfo?.progress ?? 0,
					neededXp: xpInfo?.needed ?? 0,
					ranking: standing?.rank ?? null,
					cash: account?.wallet ?? 0,
					bank: account?.bank ?? 0,
					reputation: 0,
					songsPlayed,
					listeningTime: formatListeningDuration(totalListenMs),
					badges,
				}).catch(() => null);

				const fields =
					profile !== null
						? [
								{ name: "Favourite song", value: profile.favouriteSong, inline: true },
								{ name: "Favourite game", value: profile.favouriteGame ?? "Not set", inline: true },
								{ name: "Hobbies", value: profile.hobbies ?? "Not set", inline: true },
								{
									name: "Birthday",
									value: profile.birthday !== null ? discordTime(profile.birthday, "D") : "Not set",
									inline: true,
								},
								{ name: "Profile created", value: discordTime(profile.createdAt, "R"), inline: true },
							]
						: [
								{ name: "Level", value: `Nv ${String(standing?.level ?? 0)}`, inline: true },
								{ name: "Economy", value: `${String((account?.wallet ?? 0) + (account?.bank ?? 0))}`, inline: true },
								{ name: "Songs Played", value: String(songsPlayed), inline: true },
							];

				await reply(interaction, {
					...(card !== null ? { files: [card] } : {}),
					embeds: [
						embed({
							category: "info",
							title: `${member?.displayName ?? target.displayName}'s profile`,
							description: bio,
							fields,
							thumbnail: avatarUrl,
							...(card !== null ? { image: "attachment://profile.png" } : {}),
						}),
					],
				});
			},
		},
		{
			name: "set",
			description: "Create or update your profile.",
			options: [
				{
					name: "about",
					description: "A short bio.",
					type: "string",
					required: true,
					maxLength: PROFILE_LIMITS.about,
				},
				{
					name: "favourite-song",
					description: "Your favourite song.",
					type: "string",
					required: true,
					maxLength: PROFILE_LIMITS.favouriteSong,
				},
				{
					name: "favourite-game",
					description: "Your favourite game.",
					type: "string",
					maxLength: PROFILE_LIMITS.favouriteGame,
				},
				{ name: "hobbies", description: "What you do for fun.", type: "string", maxLength: PROFILE_LIMITS.hobbies },
				{ name: "birthday", description: "Your birthday, as YYYY-MM-DD.", type: "string" },
			],
			async run(interaction) {
				const parsed = profileBody.safeParse({
					about: interaction.options.getString("about", true),
					favouriteSong: interaction.options.getString("favourite-song", true),
					favouriteGame: interaction.options.getString("favourite-game"),
					hobbies: interaction.options.getString("hobbies"),
					birthday: interaction.options.getString("birthday"),
				});
				if (!parsed.success) throw new UserFacingError("Write a bio and a favourite song, each within its limit.");

				const problem = profileProblem(parsed.data);
				if (problem !== null) throw new UserFacingError(PROBLEM_TEXT[problem]);

				await saveOwnProfile(interaction.user.id, parsed.data);

				await reply(interaction, {
					embeds: [successEmbed("Your profile has been saved.")],
				});
			},
		},
		{
			name: "delete",
			description: "Delete your profile.",
			async run(interaction) {
				const removed = await deleteProfile(interaction.user.id);
				if (!removed) throw new UserFacingError("You do not have a profile to delete.");

				await reply(interaction, {
					embeds: [successEmbed("Your profile has been deleted.")],
				});
			},
		},
	],
});
