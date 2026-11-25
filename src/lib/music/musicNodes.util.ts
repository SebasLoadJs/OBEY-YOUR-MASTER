import { existsSync, readFileSync } from "node:fs";
import { isIP } from "node:net";
import path from "node:path";
import { type Client } from "discord.js";
import { Connectors, Manager, type IManagerNodeConfig, type RecommendationCandidate } from "nyxlink";
import { z } from "zod";

const nodeSchema = z.object({
	id: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/),
	host: z.string().min(1).max(253),
	port: z.number().int().min(1).max(65_535),
	password: z.string().min(1).max(2_048),
	secure: z.boolean(),
	visibility: z.enum(["private", "public"]),
	priority: z.number().min(0).max(1_000).optional(),
	enabled: z.boolean().optional(),
});

export type MusicNodeConfig = z.infer<typeof nodeSchema>;

function validHost(host: string): boolean {
	return isIP(host) !== 0 || /^[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*$/.test(host);
}

/** Reads node credentials from runtime configuration without copying a private registry into source control. */
export function parseMusicNodes(value: string): MusicNodeConfig[] {
	let parsed: unknown;
	try {
		parsed = JSON.parse(value) as unknown;
	} catch {
		throw new Error("invalid_music_nodes");
	}
	const result = z.array(nodeSchema).min(1).max(20).safeParse(parsed);
	if (!result.success) throw new Error("invalid_music_nodes");
	const ids = new Set<string>();
	for (const node of result.data) {
		if (!validHost(node.host) || (node.visibility === "public" && !node.secure) || ids.has(node.id))
			throw new Error("invalid_music_nodes");
		ids.add(node.id);
	}
	if (result.data.every((node) => node.enabled === false)) throw new Error("no_audio_nodes_configured");
	return result.data;
}

/** A Podman secret takes precedence; local development reads `nodes.json`. Neither is copied into the image. */
export function loadMusicNodes(
	envJson?: string,
	filePath = existsSync("/run/secrets/music_nodes")
		? "/run/secrets/music_nodes"
		: path.resolve(process.cwd(), "nodes.json"),
): MusicNodeConfig[] | null {
	if (existsSync(filePath)) return parseMusicNodes(readFileSync(filePath, "utf8"));
	if (envJson !== undefined) return parseMusicNodes(envJson);
	return null;
}

/**
 * Keeps standard LavaSrc prefixes (`spsearch`, `amsearch`) available on Java Lavalink nodes.
 * NyxLink's built-in feature gate otherwise classifies them as NodeLink-only.
 */
function resolveLavaSrcSearch(
	query: { query: string; source?: string; signal?: AbortSignal },
	node: {
		isNodeLink?: boolean;
		rest: {
			loadTracks: (identifier: string, options?: { signal?: AbortSignal; timeoutMs?: number }) => Promise<unknown>;
		};
		manager: { options: { search?: { timeoutMs?: number } } };
	},
): Promise<unknown> | null {
	if (node.isNodeLink === true || (query.source !== "spsearch" && query.source !== "amsearch")) return null;
	return node.rest.loadTracks(`${query.source}:${query.query}`, {
		...(query.signal !== undefined ? { signal: query.signal } : {}),
		timeoutMs: node.manager.options.search?.timeoutMs ?? 8_000,
	});
}

function scoreRecommendation(candidate: RecommendationCandidate, context: { seed: RecommendationCandidate }): number {
	const title = candidate.title.toLowerCase();
	if (/(?:^|\s)#shorts?\b/i.test(title) || (candidate.durationMs > 0 && candidate.durationMs < 45_000)) {
		return -1_000;
	}
	let score = 0;
	if (candidate.author.length > 0 && candidate.author.toLowerCase() === context.seed.author.toLowerCase()) {
		score += 10;
	}
	if (candidate.title.toLowerCase() === context.seed.title.toLowerCase()) {
		score -= 500;
	}
	return score;
}

export function createMusicManager(client: Client, nodes: MusicNodeConfig[]): Manager {
	const configured: IManagerNodeConfig[] = nodes
		.filter((node) => node.enabled !== false)
		.map((node) => ({
			identifier: node.id,
			host: node.host,
			port: node.port,
			password: node.password,
			secure: node.secure,
			...(node.priority === undefined ? {} : { priority: node.priority }),
		}));
	const manager = new Manager({
		nodes: configured,
		options: {
			database: { type: "memory" },
			resume: true,
			resumeTimeout: 60_000,
			spotify: { enabled: false },
			deezer: { enabled: false },
			node: {
				selectionStrategy: "leastLoad",
				autoMovePlayers: true,
				autoRebalance: true,
				avoidUnhealthyNodes: true,
				retryAmount: 20,
				retryDelay: 5_000,
				circuitBreaker: { failureThreshold: 5, cooldownMs: 30_000 },
				failover: { maxAttempts: 3, retryDelayMs: 250, preserveOnFailure: true },
			},
			search: {
				defaultPlatform: "youtubemusic",
				fallbackPlatforms: ["youtube", "soundcloud"],
				deduplicate: true,
				sourceHealth: true,
				cache: { ttlMs: 30_000, maxEntries: 200 },
				resultLimit: 50,
				timeoutMs: 8_000,
				resolver: resolveLavaSrcSearch as never,
			},
			recommendations: {
				score: (candidate, context) => scoreRecommendation(candidate, context),
			},
			sources: {
				disabledSources: ["pornhub", "soundgasm", "hentai", "nsfw", "tts"],
			},
			defaultPlayer: { selfDeaf: true, autoPlay: false, volume: 100, historySize: 25 },
			playerHealth: {
				checkInterval: 30_000,
				silenceTimeout: 120_000,
				maxStuckCount: 4,
				maxSilentCount: 3,
				autoRecover: true,
				resumeDebounce: 1_500,
			},
			voiceConnection: { timeout: 15_000, autoReconnect: true, maxReconnectAttempts: 3, reconnectDelay: 2_500 },
			trackHandling: { autoSkipOnError: false, skipStuckTracks: false, retryFailedTracks: true, maxRetryAttempts: 3 },
		},
	});
	manager.use(new Connectors.DiscordJs(), client);
	return manager;
}
