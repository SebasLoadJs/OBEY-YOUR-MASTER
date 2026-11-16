import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { Colors, resolveColor } from "discord.js";
import { ALL_CATEGORIES, CATEGORIES } from "@config/categories";
import { theme } from "@config/theme";

const SRC = resolve(__dirname, "../..", "src");

function everySourceFile(directory: string, found: string[] = []): string[] {
	for (const entry of readdirSync(directory)) {
		const path = join(directory, entry);
		if (statSync(path).isDirectory()) everySourceFile(path, found);
		else if (entry.endsWith(".ts")) found.push(path);
	}

	return found;
}

describe("the category palette", () => {
	it("uses OBEY's one brand colour for every category", () => {
		const colours = ALL_CATEGORIES.map((category) => resolveColor(CATEGORIES[category].colour));
		expect(new Set(colours)).toEqual(new Set([resolveColor(theme.colours.default)]));
	});

	it("uses a colour discord.js can resolve", () => {
		for (const category of ALL_CATEGORIES) {
			expect(resolveColor(CATEGORIES[category].colour)).toBe(resolveColor(theme.colours.default));
		}
	});
});

describe("the semantic palette", () => {
	it("uses colours discord.js can resolve", () => {
		for (const colour of Object.values(theme.colours)) {
			expect(resolveColor(colour)).toBeGreaterThanOrEqual(0);
		}
	});

	/** `theme.colours` is the only place a colour name is written. */
	it("is the only place a colour name is written", () => {
		const names = Object.keys(Colors).join("|");
		const literal = new RegExp(`colou?r:\\s*"(${names})"`);

		const offenders = everySourceFile(SRC)
			.filter((file) => !file.includes(join("src", "config")))
			.filter((file) => literal.test(readFileSync(file, "utf8")))
			.map((file) => file.slice(SRC.length + 1));

		expect(offenders).toEqual([]);
	});

	it("has files to read, so the check above cannot pass vacuously", () => {
		expect(everySourceFile(SRC).length).toBeGreaterThan(100);
	});
});
