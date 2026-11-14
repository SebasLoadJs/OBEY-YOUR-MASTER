const { runRetiredCommandReload } = require('../../bot/runtime/retired')
module.exports = {
  name: 'reloadallcmds', category: 'Owner', type: 'info', aliases: ['reloadallcommands'],
  description: 'Retired hot reload: use a code deployment or a confirmed restart', usage: 'reloadallcmds',
  run: (client, message, args) => runRetiredCommandReload(client, message, args, 'all'),
}
