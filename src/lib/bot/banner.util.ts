import { render } from "cfonts";
import chalk from "chalk";
import { consola } from "consola";
import { type Client } from "discord.js";
import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { type TestifyClient } from "@core/client";
import { colourEnabled } from "@core/terminal";
import { dashboardUrl } from "@lib/bot/dashboard.util";
import { formatNumber } from "@lib/format/format.util";

const ansi = {
	reset: "\u001b[0m",
	bold: "\u001b[1m",
	cyan: "\u001b[38;5;51m",
	green: "\u001b[38;5;84m",
	yellow: "\u001b[38;5;221m",
	grey: "\u001b[38;5;245m",
};

/** Rows are padded assuming every icon is two terminal columns wide. */
export const ICONS = {
	bot: "\u{1F916}",
	servers: "\u{1F30D}",
	members: "\u{1F465}",
	commands: "\u{1F4AC}",
	scope: "\u{1F4E1}",
	readyIn: "\u26A1",
	package: "\u{1F4E6}",
	loadedCommands: "\u{1F4C2}",
	buttons: "\u{1F518}",
	events: "\u26A1",
	messages: "\u{1F48C}",
	dashboard: "\u{1F517}",
} as const;

const RELOAD_GLYPH = "\u21BB";

const LETTERS: Record<string, string[]> = {
	A: [" █████╗ ", "██╔══██╗", "███████║", "██╔══██║", "██║  ██║", "╚═╝  ╚═╝"],
	B: ["██████╗ ", "██╔══██╗", "██████╔╝", "██╔══██╗", "██████╔╝", "╚═════╝ "],
	C: [" ██████╗", "██╔════╝", "██║     ", "██║     ", "╚██████╗", " ╚═════╝"],
	D: ["██████╗ ", "██╔══██╗", "██║  ██║", "██║  ██║", "██████╔╝", "╚═════╝ "],
	E: ["███████╗", "██╔════╝", "█████╗  ", "██╔══╝  ", "███████╗", "╚══════╝"],
	F: ["███████╗", "██╔════╝", "█████╗  ", "██╔══╝  ", "██║     ", "╚═╝     "],
	G: [" ██████╗ ", "██╔════╝ ", "██║  ███╗", "██║   ██║", "╚██████╔╝", " ╚═════╝ "],
	H: ["██╗  ██╗", "██║  ██║", "███████║", "██╔══██║", "██║  ██║", "╚═╝  ╚═╝"],
	I: ["██╗", "██║", "██║", "██║", "██║", "╚═╝"],
	J: ["     ██╗", "     ██║", "     ██║", "██   ██║", "╚█████╔╝", " ╚════╝ "],
	K: ["██╗  ██╗", "██║ ██╔╝", "█████╔╝ ", "██╔═██╗ ", "██║  ██╗", "╚═╝  ╚═╝"],
	L: ["██╗     ", "██║     ", "██║     ", "██║     ", "███████╗", "╚══════╝"],
	M: ["███╗   ███╗", "████╗ ████║", "██╔████╔██║", "██║╚██╔╝██║", "██║ ╚═╝ ██║", "╚═╝     ╚═╝"],
	N: ["███╗   ██╗", "████╗  ██║", "██╔██╗ ██║", "██║╚██╗██║", "██║ ╚████║", "╚═╝  ╚═══╝"],
	O: [" ██████╗ ", "██╔═══██╗", "██║   ██║", "██║   ██║", "╚██████╔╝", " ╚═════╝ "],
	P: ["██████╗ ", "██╔══██╗", "██████╔╝", "██╔═══╝ ", "██║     ", "╚═╝     "],
	Q: [" ██████╗ ", "██╔═══██╗", "██║   ██║", "██║▄▄ ██║", "╚██████╔╝", " ╚══▀▀═╝ "],
	R: ["██████╗ ", "██╔══██╗", "██████╔╝", "██╔══██╗", "██║  ██║", "╚═╝  ╚═╝"],
	S: ["███████╗", "██╔════╝", "███████╗", "╚════██║", "███████║", "╚══════╝"],
	T: ["████████╗", "╚══██╔══╝", "   ██║   ", "   ██║   ", "   ██║   ", "   ╚═╝   "],
	U: ["██╗   ██╗", "██║   ██║", "██║   ██║", "██║   ██║", "╚██████╔╝", " ╚═════╝ "],
	V: ["██╗   ██╗", "██║   ██║", "██║   ██║", "╚██╗ ██╔╝", " ╚████╔╝ ", "  ╚═══╝  "],
	W: ["██╗    ██╗", "██║    ██║", "██║ █╗ ██║", "██║███╗██║", "╚███╔███╔╝", " ╚══╝╚══╝ "],
	X: ["██╗  ██╗", "╚██╗██╔╝", " ╚███╔╝ ", " ██╔██╗ ", "██╔╝ ██╗", "╚═╝  ╚═╝"],
	Y: ["██╗   ██╗", "╚██╗ ██╔╝", " ╚████╔╝ ", "  ╚██╔╝  ", "   ██║   ", "   ╚═╝   "],
	Z: ["███████╗", "╚══███╔╝", "  ███╔╝ ", " ███╔╝  ", "███████╗", "╚══════╝"],
	"0": [" ██████╗ ", "██╔═████╗", "██║██╔██║", "████╔╝██║", "╚██████╔╝", " ╚═════╝ "],
	"1": [" ██╗", "███║", "╚██║", " ██║", " ██║", " ╚═╝"],
	"2": ["██████╗ ", "╚════██╗", " █████╔╝", "██╔═══╝ ", "███████╗", "╚══════╝"],
	"3": ["██████╗ ", "╚════██╗", " █████╔╝", " ╚═══██╗", "██████╔╝", "╚═════╝ "],
	"4": ["██╗  ██╗", "██║  ██║", "███████║", "╚════██║", "     ██║", "     ╚═╝"],
	"5": ["███████╗", "██╔════╝", "███████╗", "╚════██║", "███████║", "╚══════╝"],
	"6": [" ██████╗ ", "██╔════╝ ", "███████╗ ", "██╔═══██╗", "╚██████╔╝", " ╚═════╝ "],
	"7": ["███████╗", "╚════██║", "    ██╔╝", "   ██╔╝ ", "   ██║  ", "   ╚═╝  "],
	"8": [" █████╗ ", "██╔══██╗", "╚█████╔╝", "██╔══██╗", "╚█████╔╝", " ╚════╝ "],
	"9": [" █████╗ ", "██╔══██╗", "╚██████║", " ╚═══██║", " █████╔╝", " ╚════╝ "],
	"-": ["      ", "      ", "█████╗", "╚════╝", "      ", "      "],
	" ": ["   ", "   ", "   ", "   ", "   ", "   "],
};

/** Turns a word into six lines of block capitals. */
export function bigText(text: string): string[] {
	const glyphs = [...text.toUpperCase()].map((character) => LETTERS[character]).filter((glyph) => glyph !== undefined);
	if (glyphs.length === 0) return [];

	return Array.from({ length: 6 }, (_unused, line) => glyphs.map((glyph) => glyph[line] ?? "").join(""));
}

interface BannerFacts {
	name: string;
	servers: number;
	members: number;
	commands: number;
	prefix: string;
	scope: string;
	startupMs: number;
	loaded: { commands: number; buttons: number; events: number; messageHandlers: number };
	/** True under `npm run dev`, where tsx restarts the process whenever a file is saved. */
	watching: boolean;
	/** Where a browser opens the dashboard — Vite's port in development, not the one the API binds. */
	dashboardUrl: string | null;
}

export function bannerLines(facts: BannerFacts, colour: boolean, artLines = bigText(facts.name)): string[] {
	const paint = (code: string, text: string): string => (colour ? `${code}${text}${ansi.reset}` : text);
	const accent = new chalk.Instance({ level: colour ? 3 : 0 }).hex("#f43f5e");

	const art = artLines;
	const width = Math.max(64, ...art.map((line) => [...line].length));
	const rule = "═".repeat(width);

	const fact = (icon: string, label: string, value: string): string =>
		`  ${icon} ${paint(ansi.cyan, `${label.padEnd(11)}:`)} ${paint(ansi.bold, value)}`;

	const thin = "─".repeat(width);

	return [
		"",
		accent(rule),
		...art.map((line) => accent(line)),
		accent(rule),
		"",
		`  ${paint(ansi.green, "✓")} ${paint(ansi.bold, "Online and ready")}`,
		"",
		fact(ICONS.bot, "Bot", facts.name),
		fact(ICONS.servers, "Servers", formatNumber(facts.servers)),
		fact(ICONS.members, "Members", formatNumber(facts.members)),
		fact(ICONS.commands, "Commands", `${formatNumber(facts.commands)} Slash [/] and Prefix [${facts.prefix}]`),
		fact(ICONS.scope, "Visible in", facts.scope),
		fact(ICONS.readyIn, "Ready in", `${paint(ansi.green, "➜")}  ${formatNumber(facts.startupMs)}ms`),
		...(facts.dashboardUrl === null ? [] : [fact(ICONS.dashboard, "Dashboard", paint(ansi.green, facts.dashboardUrl))]),
		"",
		paint(ansi.grey, thin),
		`  ${paint(ansi.bold, `${ICONS.package} Loaded from disk`)}`,
		"",
		fact(ICONS.loadedCommands, "Commands", `${formatNumber(facts.loaded.commands)} loaded`),
		fact(ICONS.buttons, "Buttons", `${formatNumber(facts.loaded.buttons)} loaded`),
		fact(ICONS.events, "Events", `${formatNumber(facts.loaded.events)} loaded`),
		fact(ICONS.messages, "Messages", `${formatNumber(facts.loaded.messageHandlers)} loaded`),
		"",
		...(facts.watching ? [`  ${paint(ansi.yellow, RELOAD_GLYPH)} ${paint(ansi.bold, "Hot reload is on")}`, ""] : []),
		paint(ansi.grey, `  ${theme.repository}`),
		"",
	];
}

/** cfonts draws the live banner; the small built-in alphabet remains a fallback for unsupported names. */
function cfontsArt(name: string): string[] {
	const result = render(name, { font: "block", colors: ["white"], space: false, letterSpacing: 1, lineHeight: 1 });
	if (result === false) return bigText(name);
	// cfonts includes padding and may include colour codes if the host forces colour.
	// eslint-disable-next-line no-control-regex -- cfonts can return ANSI when colour is forced.
	const plainArt = result.string.replace(/\u001b\[[0-9;]*m/g, "");
	const lines = plainArt.trim().split("\n");
	const width = Math.max(0, ...lines.map((line) => [...line].length));
	return lines.map((line) => line.padEnd(width));
}

export function printBanner(
	client: TestifyClient,
	ready: Client<true>,
	prefix: string,
	scope: string,
	loaded: BannerFacts["loaded"],
): void {
	const name = botName();
	const lines = bannerLines(
		{
			name,
			servers: ready.guilds.cache.size,
			members: ready.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0),
			commands: client.commands.size,
			prefix,
			scope,
			loaded,
			startupMs: Date.now() - client.startedAt,
			watching: client.env.NODE_ENV === "development",
			dashboardUrl: dashboardUrl(client.env),
		},
		colourEnabled(),
		cfontsArt(name),
	);

	process.stdout.write(`${lines.join("\n")}\n`);
}

/** Printed when tsx tears the process down to restart it. */
export function printReloading(): void {
	const glyph = new chalk.Instance({ level: colourEnabled() ? 3 : 0 }).hex("#f43f5e")(RELOAD_GLYPH);
	consola.info(`${glyph} Change detected \u2014 reloading\u2026`);
}
