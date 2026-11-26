import { diagnoseError, formatFailover } from "nyxlink";
import { startApi } from "@api/server";
import { dashboardBuilt } from "@api/static";
import { envFile, loadEnv } from "@config/env";
import { botName } from "@core/brand";
import { TestifyClient } from "@core/client";
import { loadEverything, publishCommands, publishScope } from "@core/loader";
import { createLogger } from "@core/logger";
import { handleProcessSignals } from "@core/shutdown";
import { connectDatabase } from "@database/connection";
import {
	BootReport,
	botVersion,
	describeDatabase,
	exitOnFatalClose,
	featuresLine,
	logArchive,
	MINIMUM_NODE,
	nodeTooOld,
	printStartupFailure,
	websiteLine,
} from "@lib/bot";
import { MusicEngine } from "@lib/music/musicEngine.util";
import { createMusicManager, loadMusicNodes } from "@lib/music/musicNodes.util";
import { attachMusicSessionPersistence } from "@lib/music/musicSessionPersistence.util";
import { attachMusicVoiceLeaveTracker } from "@lib/music/musicVoiceLeave.util";
import { BOT_FEATURE_KEYS, BOT_FEATURES, switchedOff } from "@testify/shared";

async function main(): Promise<void> {
	const env = loadEnv();
	// A development bot always prints readable lines, even through `npm run dev:all`'s pipe.
	const logger = createLogger(env.LOG_LEVEL, process.stdout.isTTY === true || env.NODE_ENV === "development");

	const client = new TestifyClient(env, logger);
	handleProcessSignals(client);

	const report = new BootReport();
	report.header({
		name: botName(),
		version: botVersion(),
		mode: env.NODE_ENV,
		node: process.version,
		platform: `${process.platform} ${process.arch}`,
	});
	if (nodeTooOld(process.version)) {
		report.note(
			"warning",
			"Node",
			`${process.version} is older than the ${MINIMUM_NODE} this is tested on — update Node`,
		);
	}
	report.note("done", "Settings", `read from ${envFile().name}`);

	const { pulled } = switchedOff(env.DISABLED_FEATURES);
	if (client.featuresOff.size > 0) {
		report.note("skipped", "Features", featuresLine(BOT_FEATURE_KEYS.filter((key) => client.featuresOff.has(key))));
	}
	for (const { feature, because } of pulled) {
		logger.info(
			{ feature, because },
			`[FEATURES] ${BOT_FEATURES[feature].label} is off too, because it needs ${BOT_FEATURES[because].label}.`,
		);
	}

	await report.step(
		"Database",
		() => connectDatabase({ uri: env.MONGODB_URI, logger }),
		() => describeDatabase(env.MONGODB_URI),
	);
	// Lines logged before the database answered are held in memory and written with the first batch.
	await logArchive.start(client);

	await report.step(
		"Modules",
		() => loadEverything(client, client.featuresOff),
		(counts) =>
			`${String(counts.commands)} commands · ${String(counts.menus)} right-click · ${String(counts.buttons)} buttons · ${String(counts.events)} events`,
	);

	await report.step(
		"Commands",
		() => publishCommands(client),
		(count) => `${String(count)} registered in ${publishScope(client)}`,
	);

	const website = env.DASHBOARD_ENABLED || env.SITE_ENABLED;
	if (!website) {
		report.note("skipped", "Website", "off — set SITE_ENABLED=true to serve the landing page and docs");
	} else if (env.NODE_ENV !== "development" && !dashboardBuilt()) {
		report.note("warning", "Website", "the API will run, but the pages are not built — run npm run build");
	}

	exitOnFatalClose(client);
	if (!client.featuresOff.has("music")) {
		const nodes = loadMusicNodes(env.MUSIC_NODES_JSON);
		if (nodes !== null) {
			client.musicManager = createMusicManager(client, nodes);
			client.musicManager.on("nodeReady", (node) => {
				client.logger.info(
					{ node: node.identifier, backend: node.isNodeLink ? "nodelink" : "lavalink" },
					"[MUSIC] Audio node ready.",
				);
			});
			client.musicManager.on("nodeError", (node, error) => {
				const diagnostic = diagnoseError(error, { nodeId: node.identifier });
				client.logger.warn(
					{
						node: node.identifier,
						err: error,
						code: diagnostic.code,
						action: diagnostic.action,
						retryable: diagnostic.retryable,
					},
					"[MUSIC] Audio node error.",
				);
			});
			client.musicManager.on("playerNodeFailover", (player, failoverReport) => {
				client.logger.info(
					{ guildId: player.guildId, summary: formatFailover(failoverReport) },
					"[MUSIC] Player node failover.",
				);
			});
			client.musicManager.on("playerDisconnected", (player) => {
				client.logger.warn({ guildId: player.guildId }, "[MUSIC] Player disconnected from voice.");
			});
			client.musicManager.on("playerRecoveryFailed", (player) => {
				client.logger.warn({ guildId: player.guildId }, "[MUSIC] Player voice recovery failed.");
			});
			client.musicEngine = new MusicEngine(client.musicManager);
			client.stopMusicPersistence = attachMusicSessionPersistence(client.musicEngine, client.logger);
			attachMusicVoiceLeaveTracker(client);
			const recordedPlaybacks = new Map<string, string>();
			const activeVoiceChannels = new Map<string, string>();
			client.musicEngine.subscribe((snapshot) => {
				if (snapshot.status === "playing" && snapshot.current !== null && snapshot.playbackId !== undefined) {
					if (recordedPlaybacks.get(snapshot.guildId) === snapshot.playbackId) return;
					recordedPlaybacks.set(snapshot.guildId, snapshot.playbackId);
					if (snapshot.voiceChannelId !== null) {
						activeVoiceChannels.set(snapshot.guildId, snapshot.voiceChannelId);
						const status = `${snapshot.current.title} — ${snapshot.current.author}`.slice(0, 120);
						void client.rest
							.put(`/channels/${snapshot.voiceChannelId}/voice-status`, { body: { status } })
							.catch(() => undefined);
					}
					return;
				}
				if (snapshot.status === "disconnected" || snapshot.status === "idle") {
					recordedPlaybacks.delete(snapshot.guildId);
					const channelId = snapshot.voiceChannelId ?? activeVoiceChannels.get(snapshot.guildId);
					if (channelId !== undefined) {
						activeVoiceChannels.delete(snapshot.guildId);
						void client.rest
							.put(`/channels/${channelId}/voice-status`, { body: { status: "" } })
							.catch(() => undefined);
					}
				}
			});
			report.note("done", "Audio nodes", `${String(nodes.filter((node) => node.enabled !== false).length)} configured`);
		}
	}
	report.note("working", "Discord", "logging in…");
	await client.login(env.DISCORD_TOKEN);

	// After login, so the cache is filled; a website that fails to start does not stop the bot.
	if (website) {
		startApi(client, env)
			.ready.then(() => report.note("done", "Website", websiteLine(env)))
			.catch(() => report.note("warning", "Website", "could not start — the reason is in the log above"));
	}
}

// Startup is the one place a failure still exits: a bot that never connected has nothing to keep alive.
main().catch((error: unknown) => {
	printStartupFailure(error);
	process.exit(1);
});
