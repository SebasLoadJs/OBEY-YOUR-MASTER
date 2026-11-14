const { runPrefixBanList } = require('../../services/moderation/discord/bans')

module.exports = {
  name: 'listbans', category: 'Administration', aliases: ['banhammer', 'tempban'],
  description: 'Consulta la lista de vetos por mensaje privado', usage: 'listbans [página]', type: 'server',
  run: (client, message, args) => runPrefixBanList(client, message, args, 'listbans'),
}
