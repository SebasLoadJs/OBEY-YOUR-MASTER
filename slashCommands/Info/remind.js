'use strict'

const { parseReminderDelay, scheduleReminder } = require('../../services/jobs/reminders')
const { statusEmbed, badge, highlight } = require('../../services/presentation/discordUi')

module.exports = {
  name: 'remind',
  description: 'Programa un recordatorio personal por DM (o en este canal si tienes DMs cerrados)',
  options: [
    {
      String: {
        name: 'tiempo',
        description: 'Ej: 10m, 2h, 1d (entre 10 segundos y 30 días)',
        required: true,
      },
    },
    {
      String: {
        name: 'mensaje',
        description: '¿Qué quieres que te recuerde?',
        required: true,
      },
    },
  ],
  run: async (client, interaction) => {
    const tiempo = interaction.options.getString('tiempo', true)
    const mensaje = interaction.options.getString('mensaje', true).trim()

    const delayMs = parseReminderDelay(tiempo)
    if (!delayMs) {
      return interaction.reply({
        embeds: [
          statusEmbed({
            title: 'Tiempo inválido',
            tone: 'danger',
            description: `${badge('Formato')} Usa valores como \`10m\`, \`2h\` o \`1d\` (mínimo **10s**, máximo **30d**).`,
          }),
        ],
        ephemeral: true,
      })
    }

    const result = await scheduleReminder(client, {
      userId: interaction.user.id,
      guildId: interaction.guild?.id || null,
      channelId: interaction.channelId,
      message: mensaje,
      delayMs,
    })

    const unix = Math.floor(result.deliverAt / 1000)
    return interaction.reply({
      embeds: [
        statusEmbed({
          title: '⏰ Recordatorio programado',
          tone: 'success',
          description: [
            `${badge(result.mode === 'bullmq' ? 'Cola durable' : 'Activo')} Te avisaré por **DM** (o aquí si los tienes cerrados).`,
            '',
            highlight('Mensaje', mensaje, { code: false }),
            highlight('Cuándo', `<t:${unix}:R> · <t:${unix}:F>`, { code: false }),
          ].join('\n'),
        }),
      ],
      ephemeral: true,
    })
  },
}
