module.exports = {
  name: 'tremolo', category: 'Filter',
  aliases: ["trem"],
  description: 'Activa/desactiva Tremolo',
  usage: 'tremolo',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('tremolo'),
}
