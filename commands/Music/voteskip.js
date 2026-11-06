const { fx, err, E } = require("../../bot/modulos/musica/vistas/respuestas")
const { voteSkip } = require('../../handlers/music/votes')
module.exports = {
  name: 'voteskip', category: 'Music',
  aliases: ['vskip'],
  description: 'Vota para saltar la canción actual',
  usage: 'voteskip',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: async (client, message) => {
    const result = await voteSkip(client, message.guild, message.author.id)
    const success = {
      added: `Voto registrado (${result.votes}/${result.required}).`,
      already_voted: `Ya habías votado (${result.votes}/${result.required}).`,
      skipped: `Votación completada (${result.votes}/${result.required}). Canción saltada.`,
    }
    const errors = {
      no_track: 'No hay música reproduciéndose.',
      no_voice_channel: 'El reproductor no está conectado a un canal de voz.',
      not_in_voice: 'Tenés que estar en el mismo canal de voz que el bot para votar.',
      skip_pending: 'El salto ya está en proceso.',
      stale_track: 'La canción cambió mientras se registraba el voto. Volvé a votar.',
      skip_failed: 'La votación alcanzó la mayoría, pero no se pudo confirmar el salto. Reintentá.',
      unavailable: 'No se pudo comprobar el estado del voto. Reintentá.',
    }
    const text = success[result.status] || errors[result.status] || errors.unavailable
    return message.reply({ embeds: [success[result.status] ? fx(E.skip, text) : err(text)] }).catch(() => {})
  },
}
