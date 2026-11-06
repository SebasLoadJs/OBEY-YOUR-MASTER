const { fx, err, E } = require("../../bot/modulos/musica/vistas/respuestas")
module.exports = {
  name: 'shuffle', category: 'Music',
  aliases: ['mix'],
  description: 'Activa o desactiva la mezcla de la cola',
  usage: 'shuffle',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: async (client, message) => {
    const guildId = message.guild.id
    const state = client.music?.getState(guildId)
    if (!state?.queue?.length) return message.reply({ embeds: [err('La cola está vacía.')] }).catch(() => {})
    try {
      const enabled = await client.music.shuffle(guildId)
      return message.reply({ embeds: [fx(E.shuffle, enabled
        ? `Cola mezclada — **${state.queue.length}** pistas.`
        : `Mezcla desactivada. Se restauró el orden de **${state.queue.length}** pistas.`)] }).catch(() => {})
    } catch {
      return message.reply({ embeds: [err('No se pudo cambiar el orden de la cola. Reintentá.')] }).catch(() => {})
    }
  },
}
