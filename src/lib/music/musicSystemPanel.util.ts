import { ButtonStyle } from "discord.js";
import { emojiComponent, emojiText } from "@config/emojis";
import { customId } from "@core/button";
import { button, roleSelect, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { MUSIC_ID } from "@lib/music/music.constants";
import { MUSIC_LIMITS } from "@lib/music/musicSettings.util";
import { type MusicSettings } from "@testify/shared";

/** Whether the music system runs in this server, and which roles may drive it. */

export function djLine(settings: MusicSettings): string {
	if (settings.djRoleIds.length === 0) return "Anybody in the server can use the player.";

	return `Only these roles can use the player: ${settings.djRoleIds.map((roleId) => `<@&${roleId}>`).join(" ")}`;
}

export function musicSystemPanel(settings: MusicSettings, userId: string, note?: string): ContainerMessage {
	const parts: ContainerPart[] = [text(`## ${emojiText("equalizer")} Music system`)];

	if (note !== undefined) parts.push(text(`-# ${note}`));

	parts.push(
		text(
			settings.enabled
				? "**On.** `/play` and the `/music` controls are available in this server."
				: "**Off.** Every music command is refused here until it is turned back on.",
		),
		row(
			button({
				id: customId(MUSIC_ID, settings.enabled ? "system-off" : "system-on", userId),
				label: settings.enabled ? "Turn off" : "Turn on",
				emoji: emojiComponent(settings.enabled ? "warning" : "success"),
				style: settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success,
			}),
		),
		divider(),
		text(`### ${emojiText("headphones")} DJ roles`),
		text(djLine(settings)),
		// Pre-ticked, so removing a role is deselecting it rather than a second control to find.
		row(
			roleSelect({
				id: customId(MUSIC_ID, "djroles", userId),
				placeholder: "Leave empty to let anybody use it",
				minValues: 0,
				maxValues: MUSIC_LIMITS.maxDjRoles,
				defaultRoleIds: settings.djRoleIds,
			}),
		),
		text("-# Anybody with Manage Server can always use the player, whatever is chosen here."),
		divider(),
		text(`### ${emojiText("music")} NyxLink audio`),
		text(
			[
				`${emojiText(settings.sponsorBlock ? "successMotion" : "error")} **SponsorBlock:** ${settings.sponsorBlock ? "On" : "Off"}`,
				`${emojiText(settings.loudnessNormalizer ? "successMotion" : "error")} **Loudness:** ${settings.loudnessNormalizer ? "On" : "Off"}`,
				`${emojiText(settings.fadingEnabled ? "successMotion" : "error")} **Fading:** ${settings.fadingEnabled ? "On" : "Off"}`,
				`${emojiText(settings.crossfadeEnabled ? "successMotion" : "error")} **Crossfade:** ${settings.crossfadeEnabled ? "On" : "Off"}`,
			].join(" · "),
		),
		row(
			button({
				id: customId(MUSIC_ID, "toggle-sponsorblock", userId),
				label: "SponsorBlock",
				emoji: emojiComponent(settings.sponsorBlock ? "success" : "error"),
				style: settings.sponsorBlock ? ButtonStyle.Success : ButtonStyle.Secondary,
			}),
			button({
				id: customId(MUSIC_ID, "toggle-normalize", userId),
				label: "Loudness",
				emoji: emojiComponent(settings.loudnessNormalizer ? "success" : "error"),
				style: settings.loudnessNormalizer ? ButtonStyle.Success : ButtonStyle.Secondary,
			}),
			button({
				id: customId(MUSIC_ID, "toggle-fading", userId),
				label: "Fading",
				emoji: emojiComponent(settings.fadingEnabled ? "success" : "error"),
				style: settings.fadingEnabled ? ButtonStyle.Success : ButtonStyle.Secondary,
			}),
			button({
				id: customId(MUSIC_ID, "toggle-crossfade", userId),
				label: "Crossfade",
				emoji: emojiComponent(settings.crossfadeEnabled ? "success" : "error"),
				style: settings.crossfadeEnabled ? ButtonStyle.Success : ButtonStyle.Secondary,
			}),
		),
	);

	return containerMessage(container({ category: "music", parts }));
}
