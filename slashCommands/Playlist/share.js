const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require('discord.js')
const Playlist = require('../../database/schemas/PlaylistSchema')
const { exactPlaylistName } = require('../../services/music/playlists')
const { isLikedPlaylist, AUTOMATIC_MESSAGE } = require('../../services/music/playlists')

module.exports = {
  name: 'share',
  description: 'Hacer una playlist pública o privada',
  options: [
    { String: { name: 'nombre', description: 'Nombre de la playlist', required: true } },
    {
      StringChoices: {
        name: 'visibilidad',
        description: 'Pública = visible para todos; Privada = solo tú',
        required: true,
        choices: [
          { name: '🌐 Pública',  value: 'public'  },
          { name: '🔒 Privada', value: 'private' },
        ],
      },
    },
  ],
  run: async (client, interaction) => {
    const name       = interaction.options.getString('nombre').trim()
    const visibility = interaction.options.getString('visibilidad')
    if (isLikedPlaylist(name)) return interaction.reply({ ephemeral: true,
      embeds: [new EmbedBuilder().setColor(0x5865F2).setDescription(AUTOMATIC_MESSAGE)] })
    await interaction.deferReply({ ephemeral: true })

    const playlist = await Playlist.findOneAndUpdate(
      { userId: interaction.user.id, name: exactPlaylistName(name) },
      { isPublic: visibility === 'public' },
      { new: true },
    ).catch(() => null)

    if (!playlist)
      return interaction.editReply({
        embeds: [new EmbedBuilder().setColor(0xED4245)
          .setDescription(obeyUi.limit(`${obeyUi.markup("icon.error")} No tienes una playlist llamada **${name}**.`, 4096))],
      })

    const label = playlist.isPublic ? obeyUi.owned('🌐 Pública') : obeyUi.owned('🔒 Privada')
    const desc  = playlist.isPublic
      ? `Cualquiera puede verla con \`/playlist show nombre: ${playlist.name} usuario: @${interaction.user.username}\`.`
      : 'Solo tú puedes verla.'

    await interaction.editReply({
      embeds: [new EmbedBuilder().setColor(0x5865F2)
        .setTitle(obeyUi.limit(`${obeyUi.markup("icon.success")} Playlist actualizada — ${label}`, 256))
        .setDescription(obeyUi.limit(`**${playlist.name}** ahora es **${label.slice(3)}**.\n${desc}`, 4096))],
    })
  },
}
