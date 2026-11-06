module.exports = {
  name: 'china', category: 'Filter',
  aliases: [],
  description: 'Activa Nightcore (china)',
  usage: 'china',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('nightcore'),
}
