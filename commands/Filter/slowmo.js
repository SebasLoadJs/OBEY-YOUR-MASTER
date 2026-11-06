module.exports = {
  name: 'slowmo', category: 'Filter',
  aliases: ["slow","slowed"],
  description: 'Activa/desactiva Slowed',
  usage: 'slowmo',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('slowed'),
}
