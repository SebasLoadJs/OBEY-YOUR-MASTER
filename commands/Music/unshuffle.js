const { fx, err, E } = require("../../bot/modulos/musica/vistas/respuestas")
module.exports = {
  name: 'unshuffle', category: 'Music',
  aliases: [],
  description: 'Desactiva el modo aleatorio y recupera el orden anterior de la cola',
  usage: 'unshuffle',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: async (client, message) => {
    const guildId = message.guild.id
    const state = client.music?.getState(guildId)
    if (!state?.queue?.length) return message.reply({ embeds: [err('La cola está vacía.')] }).catch(() => {})
    if (!state.shuffle) return message.reply({ embeds: [fx(E.shuffle, 'La mezcla ya estaba desactivada.')] }).catch(() => {})
    try {
      await client.music.unshuffle(guildId)
      return message.reply({ embeds: [fx(E.shuffle, `Mezcla desactivada. Orden recuperado para **${state.queue.length}** pistas.`)] }).catch(() => {})
    } catch {
      return message.reply({ embeds: [err('No se pudo recuperar el orden de la cola. Reintentá.')] }).catch(() => {})
    }
  },
}
