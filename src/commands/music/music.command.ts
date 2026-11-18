import { PermissionFlagsBits } from "discord.js";
import { type TestifyClient } from "@core/client";
import { asMember, type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { reply } from "@lib/discord";
import {
	applyMusicSettings,
	LOOP_MODES,
	MAX_VOLUME,
	MIN_VOLUME,
	MUSIC_SYSTEM_SUBCOMMAND,
	musicSystemPanel,
	readMusicSettings,
	readMusicSources,
	requireMusicEngine,
	requireMusicPlayer,
	sameNativeChannel,
	showNativePanel,
	sourcesLine,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";
import { type MusicPlayerSnapshot } from "@testify/shared";

const SYSTEM_ACTIONS = { enable: "enable", disable: "disable", roles: "roles" } as const;

function playerOf(interaction: CommandInput, client: TestifyClient): MusicPlayerSnapshot {
	const snapshot = requireMusicPlayer(client, inGuild(interaction).id);
	sameNativeChannel(snapshot, asMember(interaction));
	return snapshot;
}

export default recordsSettings(
	["music.update"],
	defineCommand({
		name: "music",
		description: "Controls the player.",
		category: "music",
		guildOnly: true,
		async autocomplete(interaction) {
			const typed = interaction.options.getFocused().trim().toLowerCase();
			const guildId = interaction.guildId;
			const settings = guildId === null ? null : await readMusicSettings(guildId);
			const state = settings === null ? "" : settings.enabled ? " (it is on)" : " (it is off)";
			const chosen = settings === null ? 0 : settings.djRoleIds.length;
			const offered = [
				{ name: `Turn the music system on${state}`, value: SYSTEM_ACTIONS.enable },
				{ name: `Turn the music system off${state}`, value: SYSTEM_ACTIONS.disable },
				{
					name:
						chosen === 0
							? "Choose who may use it (anybody can now)"
							: `Choose who may use it (${String(chosen)} roles)`,
					value: SYSTEM_ACTIONS.roles,
				},
			];
			await interaction.respond(offered.filter((choice) => choice.value.startsWith(typed)));
		},
		subcommands: [
			{
				name: "queue",
				description: "Shows what is playing and what is next.",
				aliases: ["q"],
				options: [{ name: "page", description: "Which page of the queue.", type: "integer", min: 1 }],
				async run(interaction, client) {
					await showNativePanel(
						interaction,
						playerOf(interaction, client),
						undefined,
						(interaction.options.getInteger("page") ?? 1) - 1,
					);
				},
			},
			{
				name: "nowplaying",
				description: "Shows the track that is playing.",
				aliases: ["np"],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					if (snapshot.current === null) throw new UserFacingError("Nothing is playing.");
					await showNativePanel(interaction, snapshot);
				},
			},
			...(["skip", "pause", "resume", "stop", "shuffle", "clear", "leave"] as const).map((name) => ({
				name,
				...(name === "skip" ? { aliases: ["s"] } : name === "leave" ? { aliases: ["disconnect", "dc"] } : {}),
				description: {
					skip: "Skips the current track.",
					pause: "Pauses playback.",
					resume: "Resumes playback.",
					stop: "Stops playing and clears the queue.",
					shuffle: "Shuffles what has not played yet.",
					clear: "Clears everything after the current track.",
					leave: "Stops and leaves the voice channel.",
				}[name],
				async run(interaction: CommandInput, client: TestifyClient) {
					playerOf(interaction, client);
					const engine = requireMusicEngine(client);
					const guildId = inGuild(interaction).id;
					const result = await engine[name === "leave" ? "stop" : name](guildId);
					await showNativePanel(interaction, result);
				},
			})),
			{
				name: "loop",
				description: "Repeats the track, the queue, or nothing.",
				options: [
					{
						name: "mode",
						description: "What to repeat.",
						type: "string",
						required: true,
						choices: LOOP_MODES.map((mode) => ({ name: mode, value: mode })),
					},
				],
				async run(interaction, client) {
					playerOf(interaction, client);
					const mode = interaction.options.getString("mode", true);
					await showNativePanel(
						interaction,
						await requireMusicEngine(client).loop(
							inGuild(interaction).id,
							mode === "off" ? "none" : (mode as "track" | "queue"),
						),
					);
				},
			},
			{
				name: "remove",
				description: "Removes one track from the queue.",
				options: [
					{ name: "position", description: "Its number in the queue.", type: "integer", required: true, min: 1 },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const position = interaction.options.getInteger("position", true);
					const track = snapshot.queue.at(position - 1);
					if (track === undefined) throw new UserFacingError("There is no track at that position.");
					await showNativePanel(
						interaction,
						await requireMusicEngine(client).remove(snapshot.guildId, position),
						`Removed **${track.title}**.`,
					);
				},
			},
			{
				name: "volume",
				description: "Sets how loud the player is.",
				aliases: ["vol"],
				options: [
					{
						name: "percent",
						description: "0 to 200. 100 is the track's own level; the player starts at 50.",
						type: "integer",
						min: MIN_VOLUME,
						max: MAX_VOLUME,
					},
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const wanted = interaction.options.getInteger("percent");
					await showNativePanel(
						interaction,
						wanted === null ? snapshot : await requireMusicEngine(client).volume(snapshot.guildId, wanted),
					);
				},
			},
			{
				name: MUSIC_SYSTEM_SUBCOMMAND,
				private: true,
				description: "Turns the music system on or off, and picks who may use it.",
				permissions: [PermissionFlagsBits.ManageGuild],
				options: [
					{
						name: "action",
						description: "Leave it out to open the settings panel.",
						type: "string",
						autocomplete: true,
					},
				],
				async run(interaction) {
					const guild = inGuild(interaction);
					const action = interaction.options.getString("action");
					if (action === null || action === SYSTEM_ACTIONS.roles) {
						await reply(interaction, musicSystemPanel(await readMusicSettings(guild.id), interaction.user.id));
						return;
					}
					if (action !== SYSTEM_ACTIONS.enable && action !== SYSTEM_ACTIONS.disable) {
						throw new UserFacingError("Pick `enable`, `disable` or `roles`.");
					}
					const enabled = action === SYSTEM_ACTIONS.enable;
					const settings = await applyMusicSettings(guild.id, { enabled }, interaction.user.id);
					await reply(
						interaction,
						musicSystemPanel(settings, interaction.user.id, enabled ? "Music is on." : "Music is off."),
					);
				},
			},
			{
				name: "status",
				private: true,
				description: "Shows where music comes from, and which players the host has installed.",
				async run(interaction, client) {
					await reply(interaction, {
						content: [
							client.musicManager === null ? "Audio nodes are not configured." : "Audio nodes are configured.",
							sourcesLine(await readMusicSources()),
						].join("\n"),
					});
				},
			},
		],
	}),
);
