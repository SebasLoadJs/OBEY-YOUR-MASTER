const { AttachmentBuilder } = require('discord.js')
const emojiUi = require("../../services/assets/system")
const { buildNPEmbed, buildControls, renderNowPlayingCard } = require("../../services/music/embeds")
const { statusEmbed, webLinkRow } = require("../../services/presentation/discordUi")

module.exports = {
  name: 'nowplaying',
  description: 'Muestra la cancion que se esta reproduciendo ahora',
  parameters: { type: 'music', activeplayer: false, previoussong: false },
  options: [
    {
      Boolean: {
        name: 'tarjeta',
        description: 'Genera y adjunta la tarjeta visual PNG de la pista actual',
        required: false,
      },
    },
  ],
  run: async (client, interaction) => {
    await interaction.deferReply()
    const state = client.music?.getState(interaction.guild.id)
    if (!state?.currentTrack) {
      return interaction.editReply({
        embeds: [
          statusEmbed({
            tone: 'neutral',
            description: emojiUi.owned('❌ No hay música reproduciéndose ahora mismo.'),
          }),
        ],
      })
    }

    const embed = buildNPEmbed(client, interaction.guild.id, state)
    const rows = buildControls(state, { locale: state.locale || 'es' })
    const webRow = webLinkRow('Abrir Estudio Web', `/panel?server=${interaction.guild.id}&view=music`)
    if (webRow && rows.length < 5) rows.push(webRow)

    const files = []
    if (interaction.options?.getBoolean?.('tarjeta')) {
      try {
        const png = await renderNowPlayingCard(state.currentTrack, state)
        if (Buffer.isBuffer(png)) {
          files.push(new AttachmentBuilder(png, { name: 'obey-nowplaying.png' }))
          embed.setImage('attachment://obey-nowplaying.png')
        }
      } catch {
        // Fallback silently to standard artwork embed if Canvas render fails.
      }
    }

    await interaction.editReply({ embeds: [embed], components: rows.slice(0, 5), files })
  },
}
