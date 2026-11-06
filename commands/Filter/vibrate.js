module.exports = {
  name: 'vibrate', category: 'Filter',
  aliases: ["vibrate"],
  description: 'Activa/desactiva Vibrate',
  usage: 'vibrate',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('vibrato'),
}
