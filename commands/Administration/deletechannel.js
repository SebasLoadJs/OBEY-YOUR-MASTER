const { runChannelDeletion } = require('../../services/moderation/discord/resources')
module.exports = {
  name: 'deletechannel', category: 'Administration', aliases: ['deletech'],
  description: 'Elimina un canal', usage: 'deletechannel [#canal]', type: 'channel',
  memberpermissions: ['Administrador'], run: runChannelDeletion,
}
