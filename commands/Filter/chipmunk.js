module.exports = {
  name: 'chipmunk', category: 'Filter',
  aliases: [],
  description: 'Activa Crystal Pitch',
  usage: 'chipmunk',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../services/music/commands/filter')('crystal'),
}
