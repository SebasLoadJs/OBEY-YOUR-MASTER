const { runPrefixPurge } = require('../../services/moderation/discord/purge')

module.exports = {
  name: 'clearbotmessages', aliases: ['clearbotmsgs', 'purgebotmessages', 'purgebotmsgs', 'prune'],
  category: 'Administration', type: 'channel',
  description: 'Elimina mensajes recientes de OBEY en el canal.',
  usage: 'clearbotmessages [cantidad a revisar]',
  run: (client, message, args) => runPrefixPurge(client, message, args, 'clearbotmessages'),
}
