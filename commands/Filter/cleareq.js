module.exports = {
  name: 'cleareq', category: 'Filter',
  aliases: ['clearfilter', 'nofilter', 'cf'],
  description: 'Elimina todos los filtros activos',
  usage: 'clearfilter',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../services/music/commands/filter')('off'),
}
