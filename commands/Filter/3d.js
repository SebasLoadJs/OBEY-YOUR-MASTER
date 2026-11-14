module.exports = {
  name: '3d', category: 'Filter',
  aliases: ["8d"],
  description: 'Activa/desactiva efecto 3D/8D',
  usage: '3d',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../services/music/commands/filter')('8d'),
}
