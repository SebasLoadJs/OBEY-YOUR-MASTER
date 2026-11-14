const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require('discord.js')
const { voteSkip } = require('../../services/music/votes')
module.exports = {
  name: 'removevoteskip', category: 'Music',
  aliases: ['rvs'],
  description: 'Elimina tu voto de skip',
  usage: 'removevoteskip',
  parameters: { type: 'music', activeplayer: false, previoussong: false },
  run: async (client, message) => {
    const result = await voteSkip(client, message.guild, message.author.id, { remove: true })
    const description = ({
      removed: 'Se retiró tu voto para saltar la canción actual.',
      not_voted: 'No tenías un voto registrado para esta canción.',
      no_track: 'No hay música reproduciéndose.',
      no_voice_channel: 'El reproductor no está conectado a un canal de voz.',
      skip_pending: 'La votación ya se está procesando; no se puede retirar el voto.',
      unavailable: 'No se pudo consultar la votación.',
    })[result.status] || 'La canción cambió. No hay un voto que retirar.'
    return message.reply({ embeds: [new EmbedBuilder().setColor(0x4f545c)
      .setDescription(obeyUi.limit(obeyUi.owned(description), 4096))] }).catch(() => {})
  },
}
