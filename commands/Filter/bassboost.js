module.exports = {
  name: 'bassboost', category: 'Filter',
  aliases: ["bb"],
  description: 'Activa/desactiva Bass Boost',
  usage: 'bassboost',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('bassboost'),
}
