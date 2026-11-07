const obeyUi = require("../../handlers/assets/system")
const { EmbedBuilder } = require('discord.js')
module.exports = {
  name: 'shuffle', description: 'Mezcla aleatoriamente la cola',
  parameters: { type: 'music', activeplayer: true, previoussong: false }, options: [],
  run: async (client, interaction) => {
    if (!interaction.member?.voice?.channel)
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(obeyUi.limit(obeyUi.owned('❌ Debes estar en un canal de voz.'), 4096))], ephemeral: true })
    await interaction.deferReply()
    try {
      const enabled = await client.music.shuffle(interaction.guild.id)
      if (typeof enabled !== 'boolean') throw Error('music_shuffle_unconfirmed')
      const state = client.music?.getState(interaction.guild.id)
      await interaction.editReply({ embeds: [new EmbedBuilder().setColor(enabled ? 0x1DB954 : 0x5865F2)
        .setTitle(obeyUi.limit(enabled ? obeyUi.owned('🔀 Mezclar activado') : obeyUi.owned('➡️ Mezclar desactivado'), 256))
        .setDescription(obeyUi.limit(enabled
          ? `La cola se mezcló y las próximas pistas se elegirán al azar${state?.queue?.length ? ` (**${state.queue.length}** en cola)` : ''}.`
          : 'Las pistas volverán a sonar en orden.', 4096))] })
    } catch {
      await interaction.editReply({ embeds: [new EmbedBuilder().setColor(0xED4245)
        .setDescription(obeyUi.limit(obeyUi.owned('❌ No se pudo confirmar el cambio de orden. Reintentá.'), 4096))] }).catch(() => {})
    }
  },
}
