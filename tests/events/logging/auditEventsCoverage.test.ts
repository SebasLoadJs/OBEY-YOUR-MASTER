import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AUDIT_EVENTS } from "@testify/shared";

describe("audit log event coverage", () => {
	it("emits every declared audit event type from src/events", () => {
		const eventsRoot = path.resolve(process.cwd(), "src/events");
		const contents: string[] = [];

		for (const folder of readdirSync(eventsRoot)) {
			const folderPath = path.join(eventsRoot, folder);
			for (const file of readdirSync(folderPath)) {
				if (file.endsWith(".event.ts")) {
					contents.push(readFileSync(path.join(folderPath, file), "utf8"));
				}
			}
		}

		const joined = contents.join("\n");
		for (const eventName of AUDIT_EVENTS) {
			expect(joined).toContain(`event: "${eventName}"`);
		}
	});
});
