import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

interface CanvasMapEntry {
	id: string;
	source: string;
	function: string;
	files: string[];
	layouts: string[];
}

const REPO_ROOT = resolve(__dirname, "..", "..", "..");
const ASSETS_ROOT = join(REPO_ROOT, "assets", "obey-v7");
const MAP_PATH = join(ASSETS_ROOT, "INTEGRACION_TESTIFY_V7", "MAPA_CANVAS.json");

describe("OBEY V7 Canvas & Visual Assets", () => {
	it("verifies all 4 MAPA_CANVAS.json entries exist and have valid JSON layouts", () => {
		expect(existsSync(MAP_PATH)).toBe(true);
		const entries = JSON.parse(readFileSync(MAP_PATH, "utf8")) as CanvasMapEntry[];
		expect(entries.map((e) => e.id)).toEqual([
			"CANVAS-WELCOME",
			"CANVAS-FAREWELL",
			"CANVAS-MUSIC",
			"CANVAS-PROFILE",
		]);

		for (const entry of entries) {
			for (const rel of entry.files) {
				const full = join(ASSETS_ROOT, rel);
				expect(existsSync(full)).toBe(true);
				const buf = readFileSync(full);
				expect(buf.length).toBeGreaterThan(0);
				expect(createHash("sha256").update(buf).digest("hex")).toMatch(/^[a-f0-9]{64}$/);
			}
			for (const layoutRel of entry.layouts) {
				const layout = JSON.parse(readFileSync(join(ASSETS_ROOT, layoutRel), "utf8")) as {
					width: number;
					height: number;
				};
				expect(layout.width).toBeGreaterThan(0);
				expect(layout.height).toBeGreaterThan(0);
			}
		}
	});

	it("verifies dashboard/public/canvas welcome and farewell bases match V6 originals", () => {
		const pairs = [
			[
				join(ASSETS_ROOT, "AB_Produccion/produccion-v6/welcome-farewell/canvas/welcome/obey_welcome_base.png"),
				join(REPO_ROOT, "dashboard/public/canvas/welcome_base.png"),
			],
			[
				join(ASSETS_ROOT, "AB_Produccion/produccion-v6/welcome-farewell/canvas/farewell/obey_farewell_base.png"),
				join(REPO_ROOT, "dashboard/public/canvas/farewell_base.png"),
			],
		] as const;

		for (const [orig, copy] of pairs) {
			expect(existsSync(copy)).toBe(true);
			const origHash = createHash("sha256").update(readFileSync(orig)).digest("hex");
			const copyHash = createHash("sha256").update(readFileSync(copy)).digest("hex");
			expect(copyHash).toBe(origHash);
		}
	});
});
