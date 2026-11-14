const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require('discord.js')
const Playlist = require('../../database/schemas/PlaylistSchema')
const { exactPlaylistName } = require('../../services/music/playlists')
const { isLikedPlaylist, AUTOMATIC_MESSAGE } = require('../../services/music/playlists')

module.exports = {
  name: 'delete',
  description: 'Eliminar una de tus playlists',
  options: [
    { String: { name: 'nombre', description: 'Nombre de la playlist a eliminar', required: true } },
  ],
  run: async (client, interaction) => {
    const name = interaction.options.getString('nombre').trim()
    if (isLikedPlaylist(name)) return interaction.reply({ ephemeral: true,
      embeds: [new EmbedBuilder().setColor(0x5865F2).setDescription(AUTOMATIC_MESSAGE)] })
    await interaction.deferReply({ ephemeral: true })

    const playlist = await Playlist.findOneAndDelete({
      userId: interaction.user.id,
      name: exactPlaylistName(name),
    }).catch(() => null)

    if (!playlist)
      return interaction.editReply({
        embeds: [new EmbedBuilder().setColor(0xED4245)
          .setDescription(obeyUi.limit(`${obeyUi.markup("icon.error")} No tienes una playlist llamada **${name}**.`, 4096))],
      })

    await interaction.editReply({
      embeds: [new EmbedBuilder().setColor(0x22C55E)
        .setTitle(obeyUi.limit(obeyUi.owned('🗑️ Playlist eliminada'), 256))
        .setDescription(obeyUi.limit(`**${playlist.name}** eliminada correctamente (${playlist.tracks.length} canciones).`, 4096))],
    })
  },
}
