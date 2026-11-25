import { ButtonStyle, PermissionFlagsBits } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { type TestifyClient } from "@core/client";
import { asMember, type CommandInput, defineCommand, inGuild } from "@core/command";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { button, container, containerMessage, divider, reply, row, text } from "@lib/discord";
import {
	applyMusicSettings,
	enqueueCatalogTracks,
	fetchTrackLyrics,
	LOOP_MODES,
	MAX_VOLUME,
	MIN_VOLUME,
	MUSIC_FILTER_PRESETS,
	MUSIC_ID,
	MUSIC_SYSTEM_SUBCOMMAND,
	type MusicFilterPreset,
	musicSystemPanel,
	readMusicSettings,
	readMusicSources,
	recommendSimilarTracks,
	requireMusicEngine,
	requireMusicPlayer,
	sameNativeChannel,
	showNativePanel,
	showPaginatedLyrics,
	sourcesLine,
	throwMusicEngineError,
	toggleLiveLyrics,
} from "@lib/music";
import { recordsSettings } from "@lib/settings";
import { type MusicPlayerSnapshot } from "@testify/shared";

const SYSTEM_ACTIONS = { enable: "enable", disable: "disable", roles: "roles" } as const;

function parseSeekMs(raw: string): number {
	const cleaned = raw.trim();
	if (/^\d+$/.test(cleaned)) return Number(cleaned) * 1_000;
	const parts = cleaned.split(":");
	if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
		throw new UserFacingError("Use seconds or `mm:ss` (for example `1:30`).");
	}
	const numbers = parts.map(Number);
	if (numbers.length === 2) {
		const [minutes, seconds] = numbers as [number, number];
		if (seconds >= 60) throw new UserFacingError("Seconds in `mm:ss` must be below 60.");
		return (minutes * 60 + seconds) * 1_000;
	}
	const [hours, minutes, seconds] = numbers as [number, number, number];
	if (minutes >= 60 || seconds >= 60) throw new UserFacingError("Minutes and seconds must be below 60.");
	return (hours * 3_600 + minutes * 60 + seconds) * 1_000;
}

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
			...(["skip", "previous", "replay", "pause", "resume", "stop", "shuffle", "clear", "leave"] as const).map(
				(name) => ({
					name,
					...(name === "skip"
						? { aliases: ["s"] }
						: name === "previous"
							? { aliases: ["prev", "back"] }
							: name === "leave"
								? { aliases: ["disconnect", "dc"] }
								: {}),
					description: {
						skip: "Skips the current track.",
						previous: "Plays the previous track.",
						replay: "Restarts the current track from the beginning.",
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
						try {
							const result = await engine[name === "leave" ? "stop" : name](guildId);
							await showNativePanel(interaction, result);
						} catch (error) {
							throwMusicEngineError(error);
						}
					},
				}),
			),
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
				name: "seek",
				description: "Jumps to a timestamp in the current track.",
				options: [
					{
						name: "time",
						description: "Seconds or mm:ss (e.g. 90 or 1:30).",
						type: "string",
						required: true,
					},
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					if (snapshot.current === null) throw new UserFacingError("Nothing is playing.");
					const ms = parseSeekMs(interaction.options.getString("time", true));
					await showNativePanel(interaction, await requireMusicEngine(client).seek(snapshot.guildId, ms));
				},
			},
			{
				name: "forward",
				description: "Skips forward in the current track.",
				aliases: ["ff"],
				options: [
					{ name: "seconds", description: "How many seconds (default 10).", type: "integer", min: 1, max: 3600 },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					if (snapshot.current === null) throw new UserFacingError("Nothing is playing.");
					const seconds = interaction.options.getInteger("seconds") ?? 10;
					await showNativePanel(
						interaction,
						await requireMusicEngine(client).forward(snapshot.guildId, seconds * 1_000),
					);
				},
			},
			{
				name: "rewind",
				description: "Rewinds the current track.",
				aliases: ["rw"],
				options: [
					{ name: "seconds", description: "How many seconds (default 10).", type: "integer", min: 1, max: 3600 },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					if (snapshot.current === null) throw new UserFacingError("Nothing is playing.");
					const seconds = interaction.options.getInteger("seconds") ?? 10;
					await showNativePanel(
						interaction,
						await requireMusicEngine(client).rewind(snapshot.guildId, seconds * 1_000),
					);
				},
			},
			{
				name: "jump",
				description: "Jumps directly to a track in the queue.",
				options: [
					{ name: "position", description: "Track number in the queue.", type: "integer", required: true, min: 1 },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const position = interaction.options.getInteger("position", true);
					if (snapshot.queue.at(position - 1) === undefined) {
						throw new UserFacingError("There is no track at that position.");
					}
					await showNativePanel(interaction, await requireMusicEngine(client).jump(snapshot.guildId, position));
				},
			},
			{
				name: "move",
				description: "Moves a track to another position in the queue.",
				options: [
					{ name: "from", description: "Current number in the queue.", type: "integer", required: true, min: 1 },
					{ name: "to", description: "New number in the queue.", type: "integer", required: true, min: 1 },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const from = interaction.options.getInteger("from", true);
					const to = interaction.options.getInteger("to", true);
					if (from > snapshot.queueTotal || to > snapshot.queueTotal) {
						throw new UserFacingError("There is no track at that position.");
					}
					await showNativePanel(interaction, await requireMusicEngine(client).move(snapshot.guildId, from, to));
				},
			},
			{
				name: "autoplay",
				description: "Automatically plays related tracks when the queue ends.",
				options: [
					{ name: "enabled", description: "Turn autoplay on or off (leave empty to toggle).", type: "boolean" },
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const enabled = interaction.options.getBoolean("enabled") ?? undefined;
					const next = await requireMusicEngine(client).autoplay(snapshot.guildId, enabled);
					await showNativePanel(interaction, next, next.autoPlay === true ? "Autoplay enabled." : "Autoplay disabled.");
				},
			},
			{
				name: "filter",
				description: "Applies an audio filter or clears active filters.",
				options: [
					{
						name: "preset",
						description: "Which filter to toggle, or clear.",
						type: "string",
						required: true,
						choices: MUSIC_FILTER_PRESETS.map((preset) => ({ name: preset, value: preset })),
					},
				],
				async run(interaction, client) {
					const snapshot = playerOf(interaction, client);
					const preset = interaction.options.getString("preset", true) as MusicFilterPreset;
					const next = await requireMusicEngine(client).filter(snapshot.guildId, preset);
					await showNativePanel(
						interaction,
						next,
						preset === "clear" ? "Cleared audio filters." : `Updated filter: **${preset}**.`,
					);
				},
			},
			{
				name: "lyrics",
				description: "Shows lyrics for the current track or a searched song.",
				options: [
					{
						name: "query",
						description: "Song title or Artist - Song (leave empty for current track).",
						type: "string",
					},
					{
						name: "live",
						description: "Toggle live synced karaoke lyrics for the current track.",
						type: "boolean",
					},
				],
				async run(interaction, client) {
					const guildId = inGuild(interaction).id;
					const language = readerLanguage(interaction);
					const live = interaction.options.getBoolean("live") === true;
					if (live) {
						requireMusicPlayer(client, guildId);
						await interaction.deferReply();
						await toggleLiveLyrics(interaction, client, requireMusicEngine(client), guildId, language);
						return;
					}
					const rawQuery = interaction.options.getString("query")?.trim();
					const hasQuery = rawQuery !== undefined && rawQuery.length > 0;
					const snapshot = hasQuery ? null : requireMusicPlayer(client, guildId);
					let title = snapshot?.current?.title ?? "";
					let author = snapshot?.current?.author;
					const durationMs = hasQuery ? undefined : snapshot?.current?.length;
					if (hasQuery) {
						const parts = rawQuery.split(" - ");
						if (parts.length > 1) {
							author = parts[0]?.trim();
							title = parts.slice(1).join(" - ").trim();
						} else {
							title = rawQuery;
							author = undefined;
						}
					}
					if (!title) throw new UserFacingError("Nothing is playing. Provide a song name.");
					await interaction.deferReply();
					const nodeLyrics = hasQuery
						? null
						: await requireMusicEngine(client)
								.loadNodeLyrics(guildId)
								.catch(() => null);
					const result =
						nodeLyrics !== null && (nodeLyrics.synced || nodeLyrics.plain !== null)
							? nodeLyrics
							: await fetchTrackLyrics({
									title,
									...(author ? { author } : {}),
									...(durationMs ? { durationMs } : {}),
								});
					const body =
						result.plain ?? (result.lines.length > 0 ? result.lines.map((line) => line.text).join("\n") : null);
					if (!body) {
						throw new UserFacingError(`No lyrics found for **${title}**.`);
					}
					await showPaginatedLyrics(interaction, {
						title,
						...(author ? { author } : {}),
						body,
						language,
					});
				},
			},
			{
				name: "mix",
				description: "Adds a mix of similar tracks based on the current song or a query.",
				options: [
					{
						name: "query",
						description: "Seed song or artist (leave empty for current track).",
						type: "string",
					},
				],
				async run(interaction, client) {
					const guild = inGuild(interaction);
					const rawQuery = interaction.options.getString("query")?.trim();
					let seedTitle = rawQuery ?? "";
					let seedAuthor = "";
					if (!seedTitle) {
						const snapshot = playerOf(interaction, client);
						if (snapshot.current === null) {
							throw new UserFacingError("Nothing is playing. Provide a song or artist name.");
						}
						seedTitle = snapshot.current.title;
						seedAuthor = snapshot.current.author;
					}
					await interaction.deferReply();
					const tracks = await recommendSimilarTracks(client, { title: seedTitle, author: seedAuthor }, 8);
					if (tracks.length === 0) {
						throw new UserFacingError(`Could not generate a mix for **${seedTitle}**.`);
					}
					const snapshot = await enqueueCatalogTracks(client, {
						guildId: guild.id,
						member: asMember(interaction),
						textChannelId: interaction.channel?.id ?? null,
						requesterId: interaction.user.id,
						tracks,
						limit: 8,
					});
					await showNativePanel(
						interaction,
						snapshot,
						`Added ${String(tracks.length)} tracks based on **${seedTitle}**.`,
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
				name: "audio",
				private: true,
				description: "Opens 1-click audio tools for speed, chapters, song meaning, and FX.",
				async run(interaction, client) {
					const guild = inGuild(interaction);
					const snapshot = requireMusicPlayer(client, guild.id);
					const settings = await readMusicSettings(guild.id);
					const ownerId = interaction.user.id;

					await reply(
						interaction,
						containerMessage(
							container({
								category: "music",
								parts: [
									text(`## ${emojiText("equalizer")} Audio tools\n**${snapshot.current?.title ?? "Active player"}**`),
									text(
										`-# SponsorBlock: **${settings.sponsorBlock ? "On" : "Off"}** · Normalizer: **${settings.loudnessNormalizer ? "On" : "Off"}** · Fading: **${settings.fadingEnabled ? "On" : "Off"}** · Crossfade: **${settings.crossfadeEnabled ? "On" : "Off"}** (edit in \`/music system\`)`,
									),
									divider(),
									row(
										button({
											id: `${MUSIC_ID}:speed-slow:${ownerId}`,
											label: "0.85x",
											emoji: emojiComponent("rewind"),
											style: ButtonStyle.Secondary,
										}),
										button({
											id: `${MUSIC_ID}:speed-normal:${ownerId}`,
											label: "1.0x Normal",
											emoji: emojiComponent("play"),
											style: ButtonStyle.Primary,
										}),
										button({
											id: `${MUSIC_ID}:speed-fast:${ownerId}`,
											label: "1.25x",
											emoji: emojiComponent("forward"),
											style: ButtonStyle.Secondary,
										}),
									),
									row(
										button({
											id: `${MUSIC_ID}:chapters:${ownerId}`,
											label: "Chapters",
											emoji: emojiComponent("music"),
											style: ButtonStyle.Secondary,
										}),
										button({
											id: `${MUSIC_ID}:meaning:${ownerId}`,
											label: "Meaning",
											emoji: emojiComponent("lyrics"),
											style: ButtonStyle.Secondary,
										}),
										button({
											id: `${MUSIC_ID}:filter:clear:${ownerId}`,
											label: "Clear FX",
											emoji: emojiComponent("close"),
											style: ButtonStyle.Danger,
										}),
									),
								],
							}),
						),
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
