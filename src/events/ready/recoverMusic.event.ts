import { Events } from "discord.js";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { defineEvent } from "@core/event";
import { recoverMusicSessions } from "@lib/music";

export default defineEvent({
	name: Events.ClientReady,
	once: true,
	run(client: TestifyClient) {
		if (!client.musicEngine) return;
		void recoverMusicSessions(client.musicEngine, client).catch((error: unknown) => {
			client.logger.warn({ err: toError(error) }, "[MUSIC] Failed to recover persisted music sessions.");
		});
	},
});
