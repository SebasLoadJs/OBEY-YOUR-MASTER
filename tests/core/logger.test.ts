import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createLogger } from "@core/logger";
import { LogRing } from "@core/logRing";

it("redacts secrets in the terminal line and the owner log", () => {
	const writes: string[] = [];
	const output = jest.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => {
		writes.push(String(chunk));
		return true;
	});
	const ring = new LogRing();

	try {
		const logger = createLogger("info", false, ring);
		logger.info({ token: "discord-secret", nested: { password: "database-secret" }, guildId: "123" }, "Connected");
	} finally {
		output.mockRestore();
	}

	const line = JSON.parse(writes.join("")) as Record<string, unknown>;
	expect(line.token).toBe("[redacted]");
	expect(line.nested).toEqual({ password: "[redacted]" });
	expect(line.guildId).toBe("123");
	expect(ring.recent().lines[0]?.context).toMatchObject({ token: "[redacted]", nested: { password: "[redacted]" } });
});

it("prints the level badge and service tag in the terminal", () => {
	const script = [
		'const pino = require("pino");',
		'const target = require("node:path").resolve("assets/terminal-pretty.cjs");',
		'pino({ transport: { target, options: { colorize: false, translateTime: "HH:MM:ss", ignore: "pid,hostname" } } }).info({ guildId: "123" }, "[Music] Cola actualizada");',
		"setTimeout(() => process.exit(0), 300);",
	].join("\n");
	const run = spawnSync(process.execPath, ["-e", script], { cwd: resolve(__dirname, "../.."), encoding: "utf8" });

	expect(run.status).toBe(0);
	expect(run.stdout).toMatch(/\[INFO\]: \[Music\] Cola actualizada/);
	expect(run.stdout).toContain('"guildId":"123"');
});
