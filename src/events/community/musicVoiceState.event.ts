import { Events } from "discord.js";
import { defineEvent } from "@core/event";
import { handleMusicVoiceState } from "@lib/music";

export default defineEvent({
	name: Events.VoiceStateUpdate,
	async run(client, before, after) {
		await handleMusicVoiceState(client, before, after);
	},
});
