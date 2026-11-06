module.exports = {
  name: 'nightcore', category: 'Filter',
  aliases: ["nc"],
  description: 'Activa/desactiva Nightcore',
  usage: 'nightcore',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('nightcore'),
}
