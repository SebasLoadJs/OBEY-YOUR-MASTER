const { readAutoMod, saveAutoMod } = require('../../services/moderation/automod')

module.exports = {
  name: 'automod',
  description: 'Configurar reglas de AutoMod del servidor',
  memberpermissions: ['ManageGuild'],
  options: [
    {
      StringChoices: {
        name: 'regla',
        description: 'Regla a activar o desactivar',
        required: false,
        choices: [
          ['Anti-Spam', 'antispam'],
          ['Anti-Enlaces', 'antilinks'],
          ['Anti-Invitaciones', 'antiinvite'],
          ['Anti-Mayúsculas', 'anticaps'],
        ],
      },
    },
    {
      String: {
        name: 'estado',
        description: 'on / off (si se omite, muestra la configuración actual)',
        required: false,
      },
    },
  ],
  async run(client, interaction) {
    const guildId = interaction.guildId
    const current = readAutoMod(client, guildId)
    const rule = interaction.options.getString('regla')
    const rawState = interaction.options.getString('estado')

    if (!rule) {
      return interaction.reply({
        ephemeral: true,
        content: [
          '**AutoMod actual del servidor:**',
          `• Anti-Spam: \`${current.antispam ? 'ON' : 'OFF'}\``,
          `• Anti-Enlaces: \`${current.antilinks ? 'ON' : 'OFF'}\``,
          `• Anti-Invitaciones: \`${current.antiinvite ? 'ON' : 'OFF'}\``,
          `• Anti-Mayúsculas: \`${current.anticaps ? 'ON' : 'OFF'}\``,
          `• Palabras bloqueadas: \`${current.blockedWords.length}\``,
        ].join('\n'),
      })
    }

    const enabled = rawState ? ['on', 'true', '1', 'si', 'sí'].includes(rawState.trim().toLowerCase()) : !current[rule]
    const updated = await saveAutoMod(client, guildId, { ...current, [rule]: enabled })
    return interaction.reply({
      ephemeral: true,
      content: `Regla **${rule}** actualizada a \`${updated[rule] ? 'ON' : 'OFF'}\`.`,
    })
  },
}
