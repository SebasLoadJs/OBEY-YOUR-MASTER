const { runPrefixThreadAction } = require('../../services/moderation/discord/threads')

module.exports = {
  name: 'leavethread', category: 'Administration', aliases: ['leaveth'],
  description: 'Saca el bot de un hilo', usage: 'leavethread [#hilo]', type: 'thread',
  run: (client, message, args) => runPrefixThreadAction(client, message, args, 'leavethread'),
}
