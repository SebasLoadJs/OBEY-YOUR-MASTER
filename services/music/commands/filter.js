const obeyUi = require('../../assets/system')
const { EmbedBuilder } = require('discord.js')

const failure = message => new EmbedBuilder().setColor(0xED4245)
  .setDescription(obeyUi.limit(obeyUi.owned('❌ ' + message), 4096))

// All prefix filter toggles share a single ACK-aware operation.
module.exports = preset => async (client, message) => {
  const id = message.guild.id, state = client.music?.getState(id)
  if (!state?.currentTrack) return message.reply({ embeds: [failure('No hay música reproduciéndose.')] }).catch(() => {})
  if (state.voiceChannelId && message.member?.voice?.channelId !== state.voiceChannelId) {
    return message.reply({ embeds: [failure('Tenés que estar en el mismo canal de voz que el bot.')] }).catch(() => {})
  }
  const next = preset === 'off' ? 'off' : state.filter === preset ? 'off' : preset
  try {
    const applied = await client.music.setFilter(id, next)
    if (applied !== (next === 'off' ? 'none' : next)) throw Error('filter_unconfirmed')
  } catch {
    return message.reply({ embeds: [failure('El nodo no confirmó el filtro. Reintentá.')] }).catch(() => {})
  }
  await message.react(obeyUi.reaction(next === 'off' ? '✅' : '🎛️')).catch(() => {})
}
