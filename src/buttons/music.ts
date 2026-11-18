import { type GuildMember, PermissionFlagsBits } from "discord.js";
import { type ComponentInteraction, defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import {
	applyMusicSettings,
	MUSIC_ID,
	MUSIC_LIMITS,
	musicLivePanel,
	musicSystemPanel,
	readMusicSettings,
	requireMusicEngine,
	sameNativeChannel,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";

const SYSTEM_ACTIONS = new Set(["system-on", "system-off", "djroles"]);
const PLAYER_ACTIONS = new Set([
	"pause",
	"resume",
	"previous",
	"skip",
	"stop",
	"loop",
	"shuffle",
	"volume",
	"page",
	"refresh",
]);
const NEXT_LOOP = { none: "track", track: "queue", queue: "none" } as const;

async function runSystemAction(interaction: ComponentInteraction, action: string): Promise<void> {
	const guild = interaction.guild;
	if (guild === null || !interaction.isMessageComponent()) return;
	const member = interaction.member as GuildMember;
	if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
		throw new UserFacingError("You need the Manage Server permission to change the music system.");
	}
	let note: string;
	if (action === "djroles") {
		if (!interaction.isRoleSelectMenu()) return;
		const djRoleIds = interaction.values.slice(0, MUSIC_LIMITS.maxDjRoles);
		await applyMusicSettings(guild.id, { djRoleIds }, interaction.user.id);
		note = djRoleIds.length === 0 ? "Opened the player up to everybody." : "Updated the DJ roles.";
	} else {
		const enabled = action === "system-on";
		await applyMusicSettings(guild.id, { enabled }, interaction.user.id);
		note = enabled ? "Music is on." : "Music is off.";
	}
	await interaction.update(musicSystemPanel(await readMusicSettings(guild.id), interaction.user.id, note));
}

export default recordsSettings(
	["music.update"],
	defineButton({
		id: MUSIC_ID,
		ownerOnly: true,
		async run(interaction, { client, action, args }) {
			const guild = interaction.guild;
			if (guild === null) return;
			if (SYSTEM_ACTIONS.has(action)) {
				await runSystemAction(interaction, action);
				return;
			}
			if (!interaction.isButton()) return;
			if (!PLAYER_ACTIONS.has(action)) return;
			const engine = requireMusicEngine(client);
			const snapshot = engine.snapshot(guild.id);
			if (action !== "refresh" && action !== "page") {
				if (snapshot.voiceChannelId === null || snapshot.status === "disconnected") {
					throw new UserFacingError("Nothing is playing. Use `/play` to start something.");
				}
				sameNativeChannel(snapshot, interaction.member as GuildMember);
			}
			let page = 0;
			await interaction.deferUpdate();
			switch (action) {
				case "pause":
					await engine.pause(guild.id);
					break;
				case "resume":
					await engine.resume(guild.id);
					break;
				case "previous":
					await engine.previous(guild.id);
					break;
				case "skip":
					await engine.skip(guild.id);
					break;
				case "stop":
					await engine.stop(guild.id);
					break;
				case "loop":
					await engine.loop(guild.id, NEXT_LOOP[snapshot.loop]);
					break;
				case "shuffle":
					await engine.shuffle(guild.id);
					break;
				case "volume":
					await engine.volume(guild.id, Number(args.at(0)));
					break;
				case "page":
					page = Number(args.at(0) ?? 0);
					break;
				case "refresh":
					break;
				default:
					return;
			}
			await interaction.editReply(
				musicLivePanel(engine.snapshot(guild.id), interaction.user.id, page, undefined, readerLanguage(interaction)),
			);
		},
	}),
);
