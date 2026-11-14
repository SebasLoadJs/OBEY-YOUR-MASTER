const { runPrefixThreadAction } = require('../../services/moderation/discord/threads')

module.exports = {
  name: 'deletethread', category: 'Administration', aliases: ['deleteth'],
  description: 'Elimina un hilo', usage: 'deletethread [#hilo]', type: 'thread',
  memberpermissions: ['Administrador'],
  run: (client, message, args) => runPrefixThreadAction(client, message, args, 'deletethread'),
}
