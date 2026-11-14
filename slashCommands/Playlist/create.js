const obeyUi = require("../../services/assets/system")
const { EmbedBuilder } = require('discord.js')
const Playlist = require('../../database/schemas/PlaylistSchema')
const { exactPlaylistName } = require('../../services/music/playlists')
const { isLikedPlaylist, AUTOMATIC_MESSAGE } = require('../../services/music/playlists')

const MAX_PLAYLISTS = 10
const NAME_RE       = /^[\w\s\-]{1,32}$/

module.exports = {
  name: 'create',
  description: 'Crear una nueva playlist personal',
  options: [
    { String: { name: 'nombre', description: 'Nombre de la playlist (máx. 32 caracteres)', required: true } },
  ],

  run: async (client, interaction) => {
    const userId = interaction.user.id
    const name   = interaction.options.getString('nombre').trim()
    if (isLikedPlaylist(name)) return interaction.reply({ ephemeral: true,
      embeds: [new EmbedBuilder().setColor(0x5865F2).setDescription(AUTOMATIC_MESSAGE)] })

    if (!NAME_RE.test(name))
      return interaction.reply({
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(obeyUi.limit(obeyUi.owned('❌ Nombre inválido. Solo letras, números, espacios y guiones (máx. 32 caracteres).'), 4096))],
        ephemeral: true,
      })

    await interaction.deferReply({ ephemeral: true })

    const count = await Playlist.countDocuments({ userId })
    if (count >= MAX_PLAYLISTS)
      return interaction.editReply({
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(obeyUi.limit(`${obeyUi.markup("icon.error")} Ya tienes **${MAX_PLAYLISTS}** playlists. Elimina una antes de crear otra.`, 4096))],
      })

    const exists = await Playlist.findOne({ userId, name: exactPlaylistName(name) })
    if (exists)
      return interaction.editReply({
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(obeyUi.limit(`${obeyUi.markup("icon.error")} Ya tienes una playlist llamada **${name}**.`, 4096))],
      })

    await Playlist.create({ userId, name, tracks: [] })

    await interaction.editReply({
      embeds: [
        new EmbedBuilder().setColor(0x22C55E)
          .setTitle(obeyUi.limit(obeyUi.owned('✅ Playlist creada'), 256))
          .setDescription(obeyUi.limit(`**${name}** está lista. Usa \`/playlist add\` para agregar canciones.`, 4096)),
      ],
    })
  },
}
