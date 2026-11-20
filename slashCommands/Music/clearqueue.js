'use strict'

const { ComponentType } = require('discord.js')
const { runQueueEdit } = require('../../services/music/commands/queue')
const { fmtMs } = require('../../services/music/utils')
const { statusEmbed, confirmRow, highlight, badge } = require('../../services/presentation/discordUi')

module.exports = {
  name: 'clearqueue',
  description: 'Limpia la cola sin detener la cancion actual',
  parameters: { type: 'music', activeplayer: true, previoussong: false },
  options: [],
  run: async (client, interaction) => {
    const state = client.music?.getState(interaction.guild.id)
    const queue = Array.isArray(state?.queue) ? state.queue : []
    if (queue.length === 0) {
      return interaction.reply({
        embeds: [
          statusEmbed({
            tone: 'neutral',
            description: `${badge('Cola vacía')} No hay pistas pendientes por limpiar.`,
          }),
        ],
        ephemeral: true,
      })
    }

    const totalMs = queue.reduce((acc, t) => acc + (t?.info?.length || t?.length || 0), 0)
    const prompt = await interaction.reply({
      embeds: [
        statusEmbed({
          title: '¿Confirmar limpieza de cola?',
          tone: 'warning',
          description: [
            `${badge('Acción irreversible')} Se eliminarán las pistas en espera sin detener la canción actual.`,
            '',
            highlight('Pistas en cola', queue.length),
            highlight('Duración acumulada', fmtMs(totalMs)),
          ].join('\n'),
        }),
      ],
      components: [
        confirmRow({
          confirmId: 'cq_confirm',
          cancelId: 'cq_cancel',
          confirmLabel: `Limpiar (${queue.length})`,
          cancelLabel: 'Mantener cola',
        }),
      ],
      ephemeral: true,
      fetchReply: true,
    })

    const collector = prompt.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 30_000,
      max: 1,
      filter: (i) => i.user.id === interaction.user.id,
    })

    collector.on('collect', async (btn) => {
      if (btn.customId === 'cq_cancel') {
        return btn.update({
          embeds: [
            statusEmbed({
              tone: 'neutral',
              description: '**Operación cancelada.** La cola permanece intacta.',
            }),
          ],
          components: [],
        })
      }

      await btn.deferUpdate()
      await runQueueEdit(client, interaction, { action: 'clearqueue', values: [], slash: true })
      await interaction.editReply({
        embeds: [
          statusEmbed({
            title: 'Cola limpiada',
            tone: 'success',
            description: `${badge('Listo')} Se eliminaron **${queue.length}** pistas de la cola.`,
          }),
        ],
        components: [],
      })
    })

    collector.on('end', async (collected, reason) => {
      if (collected.size === 0 && reason === 'time') {
        try {
          await interaction.editReply({
            embeds: [
              statusEmbed({
                tone: 'neutral',
                description: '⏱️ **Tiempo agotado.** La cola no fue modificada.',
              }),
            ],
            components: [],
          })
        } catch {}
      }
    })
  },
}
