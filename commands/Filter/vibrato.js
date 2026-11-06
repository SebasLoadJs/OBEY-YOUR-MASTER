module.exports = {
  name: 'vibrato', category: 'Filter',
  aliases: ["vib"],
  description: 'Activa/desactiva Vibrato',
  usage: 'vibrato',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('vibrato'),
}
