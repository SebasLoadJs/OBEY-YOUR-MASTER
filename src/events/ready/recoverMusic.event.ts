import { Events } from "discord.js";
import { type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { defineEvent } from "@core/event";
import { recoverMusicSessions } from "@lib/music";

function hasConnectedNode(client: TestifyClient): boolean {
	return client.musicManager?.hasReadyNodes === true;
}

export default defineEvent({
	name: Events.ClientReady,
	once: true,
	run(client: TestifyClient) {
		const engine = client.musicEngine;
		const manager = client.musicManager;
		if (engine === null || manager === null) return;

		let started = false;
		const runRecovery = (): void => {
			if (started) return;
			started = true;
			void recoverMusicSessions(engine, client).catch((error: unknown) => {
				client.logger.warn({ err: toError(error) }, "[MUSIC] Failed to recover persisted music sessions.");
			});
		};

		if (hasConnectedNode(client)) {
			runRecovery();
			return;
		}

		const onReady = (): void => {
			clearTimeout(timer);
			runRecovery();
		};
		const timer = setTimeout(() => {
			manager.off("nodeReady", onReady);
			if (hasConnectedNode(client)) runRecovery();
		}, 10_000);
		timer.unref();
		manager.once("nodeReady", onReady);
	},
});
