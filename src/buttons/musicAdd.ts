import { type GuildMember, MessageFlags } from "discord.js";
import { type ComponentInteraction, defineButton } from "@core/button";
import { checkMusicControl, refusalText } from "@core/checks";
import { type TestifyClient } from "@core/client";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { modalForm, successEmbed } from "@lib/discord";
import {
	attachPanelWatch,
	buildLivePanelPayload,
	describeEnqueuedNotice,
	enqueueNative,
	MUSIC_ADD_ID,
	parseNativeQuery,
	requireMusicEngine,
	sameNativeChannel,
	setGuildPanelNote,
	voiceChannelOf,
} from "@lib/music";

const QUERY_FIELD = "query";

/** Re-checked on the submit as well, because a form can sit open while a role or a switch changes. */
async function requireMusicAccess(interaction: ComponentInteraction, client: TestifyClient): Promise<GuildMember> {
	const guild = interaction.guild;
	if (guild === null) throw new UserFacingError("This only works inside a server.");

	const member = interaction.member as GuildMember;
	const refusal = await checkMusicControl(client, { userId: interaction.user.id, guildId: guild.id, member });
	if (refusal !== null) throw new UserFacingError(refusalText(refusal));

	voiceChannelOf(member);
	const snapshot = requireMusicEngine(client).snapshot(guild.id);
	if (snapshot.voiceChannelId !== null && snapshot.status !== "disconnected") sameNativeChannel(snapshot, member);

	return member;
}

export default defineButton({
	id: MUSIC_ADD_ID,

	async run(interaction, { client, action }) {
		if (action === "open" && interaction.isButton()) {
			await requireMusicAccess(interaction, client);
			const es = readerLanguage(interaction) === "es";
			await interaction.showModal(
				modalForm({
					id: MUSIC_ADD_ID,
					action: "submit",
					title: es ? "Añadir a la cola" : "Add to the queue",
					fields: [
						{
							id: QUERY_FIELD,
							label: es ? "Canción, artista o enlace" : "A link, or what to search for",
							placeholder: es
								? "Nombre de la canción y artista, o enlace..."
								: "Artist and title, or a YouTube or SoundCloud link",
							maxLength: 500,
						},
					],
				}),
			);
			return;
		}

		if (action !== "submit" || !interaction.isModalSubmit()) return;

		const member = await requireMusicAccess(interaction, client);
		const query = interaction.fields.getTextInputValue(QUERY_FIELD);
		parseNativeQuery(query);
		const guild = interaction.guild;
		if (guild === null) return;

		const language = readerLanguage(interaction);
		const before = requireMusicEngine(client).snapshot(guild.id);
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		const snapshot = await enqueueNative(client, {
			guildId: guild.id,
			member,
			textChannelId: interaction.channelId,
			rawQuery: query,
			requesterId: interaction.user.id,
			next: false,
		});
		const notice = describeEnqueuedNotice(before, snapshot, language);
		setGuildPanelNote(guild.id, notice);
		if (before.status === "disconnected" || before.current === null) {
			const payload = await buildLivePanelPayload(snapshot, interaction.user.id, 0, notice, language, client);
			const channel = interaction.channel ?? null;
			const message = interaction.message ?? null;
			if (message !== null && channel !== null && "messages" in channel) {
				await message.edit(payload).catch(() => undefined);
				attachPanelWatch(client, channel.id, message.id, channel.messages, snapshot, interaction.user.id, language);
			} else if (channel?.isSendable() === true) {
				const posted = await channel.send(payload).catch(() => null);
				if (posted !== null && "messages" in channel) {
					attachPanelWatch(client, channel.id, posted.id, channel.messages, snapshot, interaction.user.id, language);
				}
			}
		}
		await interaction.editReply({
			embeds: [successEmbed(notice)],
		});
	},
});
