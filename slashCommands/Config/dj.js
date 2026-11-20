'use strict'

const { statusEmbed, highlight, badge, webLinkRow } = require('../../services/presentation/discordUi')

module.exports = {
  name: 'dj',
  description: 'Consulta o alterna un Rol DJ para controlar la musica del servidor',
  memberpermissions: ['ManageGuild'],
  options: [
    {
      Role: {
        name: 'rol',
        description: 'Rol a añadir o quitar de la lista DJ (déjalo vacío para ver los actuales)',
        required: false,
      },
    },
  ],
  run: async (client, interaction) => {
    const guildId = interaction.guild.id
    client.settings?.ensure?.(guildId, { djroles: [] })
    const current = Array.isArray(client.settings?.get(guildId, 'djroles'))
      ? [...client.settings.get(guildId, 'djroles')]
      : []

    const role = interaction.options.getRole('rol')
    const webRow = webLinkRow('Configurar en Panel', `/panel?server=${guildId}&view=settings`)

    if (!role) {
      const roleMentions = current.length ? current.map((id) => `<@&${id}>`).join(', ') : '`Ninguno (libre)`'
      return interaction.reply({
        embeds: [
          statusEmbed({
            title: 'Roles DJ del servidor',
            tone: 'music',
            description: [
              `${badge('Configuración DJ')} Los usuarios con estos roles pueden gestionar la cola y saltar pistas sin votación.`,
              '',
              highlight('Roles activos', roleMentions, { code: false }),
              highlight('Total configurados', current.length),
            ].join('\n'),
          }),
        ],
        components: webRow ? [webRow] : [],
        ephemeral: true,
      })
    }

    const exists = current.includes(role.id)
    const next = exists ? current.filter((id) => id !== role.id) : [...current, role.id]
    client.settings?.set(guildId, next, 'djroles')

    return interaction.reply({
      embeds: [
        statusEmbed({
          title: exists ? 'Rol DJ eliminado' : 'Rol DJ añadido',
          tone: exists ? 'warning' : 'success',
          description: [
            exists
              ? `${badge('Actualizado')} Se quitó ${role} de la lista de **Roles DJ**.`
              : `${badge('Actualizado')} Se añadió ${role} como **Rol DJ**.`,
            '',
            highlight('Roles activos', next.length ? next.map((id) => `<@&${id}>`).join(', ') : '`Ninguno`', { code: false }),
          ].join('\n'),
        }),
      ],
      components: webRow ? [webRow] : [],
    })
  },
}
