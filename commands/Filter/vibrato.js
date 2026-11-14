module.exports = {
  name: 'vibrato', category: 'Filter',
  aliases: ["vib"],
  description: 'Activa/desactiva Vibrato',
  usage: 'vibrato',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../services/music/commands/filter')('vibrato'),
}
