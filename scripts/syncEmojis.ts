import { writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { REST, Routes } from "discord.js";
import { loadEnv } from "@config/env";
import { painter, stepLine } from "@core/terminal";
import { printStartupFailure } from "@lib/bot/startup.util";

export interface DiscordAppEmoji {
	id: string;
	name: string;
	animated?: boolean;
}

export interface CatalogAsset {
	id: string;
	label: string;
	group: string;
	visual_status?: string;
	preferred?: string;
}

export interface EmojiSyncReport {
	generatedAt: string;
	discordTotal: number;
	catalogTotal: number;
	matched: {
		assetId: string;
		label: string;
		discordId: string;
		discordName: string;
		animated: boolean;
		confidence: "exact" | "candidate";
	}[];
	missingFromDiscord: {
		assetId: string;
		label: string;
		group: string;
		preferred?: string;
	}[];
	excludedOrPending: string[];
	unmatchedDiscord: DiscordAppEmoji[];
}

const EXCLUDED_IDS = new Set(["C15", "M09", "M10"]);

export function normalizeEmojiName(value: string): string {
	return value
		.toLowerCase()
		.replace(/^obey[_-]?/, "")
		.replace(/_[0-9a-f]{8}$/, "")
		.replace(/^[a-z]-/, "")
		.replace(/[^a-z0-9]/g, "");
}

export function isExcludedOrPending(asset: CatalogAsset): boolean {
	if (EXCLUDED_IDS.has(asset.id)) return true;
	if (asset.group === "T" || asset.visual_status === "proposal-pending-approval") return true;
	return false;
}

/** Matches Discord Application Emojis against the V7 material catalog without assuming unverified collisions. */
export function matchCatalogWithDiscord(
	assets: readonly CatalogAsset[],
	discordEmojis: readonly DiscordAppEmoji[],
): EmojiSyncReport {
	const byExact = new Map<string, DiscordAppEmoji>();
	const byNormalized = new Map<string, DiscordAppEmoji[]>();

	for (const emoji of discordEmojis) {
		byExact.set(emoji.name.toLowerCase(), emoji);
		const norm = normalizeEmojiName(emoji.name);
		const bucket = byNormalized.get(norm) ?? [];
		bucket.push(emoji);
		byNormalized.set(norm, bucket);
	}

	const matchedIds = new Set<string>();
	const matched: EmojiSyncReport["matched"] = [];
	const missingFromDiscord: EmojiSyncReport["missingFromDiscord"] = [];
	const excludedOrPending: string[] = [];

	for (const asset of assets) {
		if (isExcludedOrPending(asset)) {
			excludedOrPending.push(asset.id);
			continue;
		}

		const exact = byExact.get(asset.id.toLowerCase()) ?? byExact.get(`obey_${asset.label.toLowerCase()}`);
		if (exact !== undefined) {
			matchedIds.add(exact.id);
			matched.push({
				assetId: asset.id,
				label: asset.label,
				discordId: exact.id,
				discordName: exact.name,
				animated: Boolean(exact.animated),
				confidence: "exact",
			});
			continue;
		}

		const candidates = byNormalized.get(normalizeEmojiName(asset.label)) ?? [];
		const first = candidates[0];
		if (first !== undefined && candidates.length === 1) {
			matchedIds.add(first.id);
			matched.push({
				assetId: asset.id,
				label: asset.label,
				discordId: first.id,
				discordName: first.name,
				animated: Boolean(first.animated),
				confidence: "candidate",
			});
			continue;
		}

		missingFromDiscord.push({
			assetId: asset.id,
			label: asset.label,
			group: asset.group,
			...(asset.preferred ? { preferred: asset.preferred } : {}),
		});
	}

	const unmatchedDiscord = discordEmojis.filter((emoji) => !matchedIds.has(emoji.id));

	return {
		generatedAt: new Date().toISOString(),
		discordTotal: discordEmojis.length,
		catalogTotal: assets.length,
		matched,
		missingFromDiscord,
		excludedOrPending,
		unmatchedDiscord,
	};
}

async function main(): Promise<void> {
	const paint = painter();
	const token = process.env.DISCORD_TOKEN ?? process.env.BOT_TOKEN ?? loadEnv().DISCORD_TOKEN;
	const clientId = process.env.DISCORD_CLIENT_ID ?? loadEnv().DISCORD_CLIENT_ID;
	const rest = new REST({ version: "10" }).setToken(token);

	const response = (await rest.get(Routes.applicationEmojis(clientId))) as {
		items?: DiscordAppEmoji[];
	};
	const discordEmojis = Array.isArray(response.items) ? response.items : [];

	const catalogPath = path.resolve(process.cwd(), "assets/obey-v7/INTEGRACION_TESTIFY_V7/CATALOGO_MATERIALES.json");
	const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as { assets: CatalogAsset[] };

	const report = matchCatalogWithDiscord(catalog.assets, discordEmojis);
	const outPath = path.resolve(process.cwd(), "assets/obey-v7/emoji-sync-report.json");
	writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

	console.log(
		stepLine("done", "Discord", `${String(report.discordTotal)} application emojis fetched`, undefined, paint),
	);
	console.log(stepLine("done", "Matched", `${String(report.matched.length)} catalog assets matched`, undefined, paint));
	console.log(
		stepLine(
			"done",
			"Missing",
			`${String(report.missingFromDiscord.length)} approved assets not yet matched`,
			undefined,
			paint,
		),
	);
	console.log(stepLine("done", "Report", path.relative(process.cwd(), outPath), undefined, paint));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main().catch((error: unknown) => {
		printStartupFailure(error);
		process.exitCode = 1;
	});
}
