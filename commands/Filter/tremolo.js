module.exports = {
  name: 'tremolo', category: 'Filter',
  aliases: ["trem"],
  description: 'Activa/desactiva Tremolo',
  usage: 'tremolo',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../services/music/commands/filter')('tremolo'),
}
