module.exports = {
  name: 'clearfilter', category: 'Filter',
  aliases: ['cleareq', 'nofilter', 'cf'],
  description: 'Elimina todos los filtros activos',
  usage: 'clearfilter',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  run: require('../../handlers/music/filter-command')('off'),
}
