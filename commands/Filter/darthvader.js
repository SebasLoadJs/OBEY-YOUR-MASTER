module.exports = {
  name: 'darthvader', category: 'Filter',
  aliases: [],
  description: 'Activa Slowed (voz grave)',
  usage: 'darthvader',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('slowed'),
}
