const { runPrefixThreadAction } = require('../../services/moderation/discord/threads')

module.exports = {
  name: 'jointhread', category: 'Administration', aliases: ['jointh'],
  description: 'Une el bot a un hilo activo', usage: 'jointhread [#hilo]', type: 'thread',
  run: (client, message, args) => runPrefixThreadAction(client, message, args, 'jointhread'),
}
