const { runRoleDeletion } = require('../../services/moderation/discord/resources')
module.exports = {
  name: 'deleterole', category: 'Administration', aliases: ['roledelete', 'delete-role', 'role-delete'],
  cooldown: 4, description: 'Elimina un rol tras confirmar', usage: 'deleterole @rol',
  type: 'role', run: runRoleDeletion,
}
