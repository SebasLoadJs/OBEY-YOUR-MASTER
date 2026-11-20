const emojiUi = require("../../services/assets/system")
const { buildQueueEmbed, buildQueueRows } = require("../../services/music/embeds")
const { statusEmbed } = require("../../services/presentation/discordUi")
const { localeFor } = require("../../services/i18n")

module.exports = {
  name: 'queue',
  description: 'Muestra la cola de reproduccion',
  parameters: { type: 'music', activeplayer: false, previoussong: false },
  options: [{ Integer: { name: 'pagina', description: 'Pagina de la cola', required: false } }],
  run: async (client, interaction) => {
    await interaction.deferReply({ ephemeral: true })
    const state = client.music?.getState(interaction.guild.id)
    if (!state?.currentTrack) {
      return interaction.editReply({
        embeds: [
          statusEmbed({
            tone: 'neutral',
            description: emojiUi.owned('❌ No hay música reproduciéndose.'),
          }),
        ],
      })
    }

    const total = Array.isArray(state.queue) ? state.queue.length : 0
    const pages = Math.max(1, Math.ceil(total / 10))
    const page = Math.max(1, Math.min(pages, interaction.options.getInteger('pagina') || 1))
    const locale = localeFor(client, interaction.guild.id)

    await interaction.editReply({
      embeds: [buildQueueEmbed(state, page)],
      components: buildQueueRows(page, pages, locale),
    })
  },
}
