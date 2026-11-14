const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require('discord.js')

module.exports = {
  name: 'notstonks',
  description: 'Not Stonks meme con tu texto',
  options: [
    { String: { name: 'texto', description: 'Texto del meme', required: true } },
  ],

  run: async (client, interaction) => {
    if (!client.settings.get(interaction.guild.id, 'FUN'))
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(obeyUi.limit(obeyUi.owned('❌ El sistema de diversión no está activado.'), 4096))],
        ephemeral: true,
      })

    const text    = interaction.options.getString('texto')
    const encoded = encodeURIComponent(text.replace(/\s+/g, '_'))
    const url     = `https://api.memegen.link/images/panik/_/${encoded}.png`

    await interaction.reply({
      embeds: [
        new EmbedBuilder().setColor(0xED4245)
          .setAuthor(obeyMeta.asAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() }))
          .setImage(url),
      ],
    })
  },
}
