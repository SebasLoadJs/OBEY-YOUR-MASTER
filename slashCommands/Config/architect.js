const obeyMeta = require("../../services/presentation/metadata")
const obeyUi = require("../../services/assets/system")
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js')
const { diffBlueprint } = require('../../services/architect/diff')
module.exports = {
  name: 'architect', description: 'Analizar el servidor y consultar tu propuesta Architect', memberpermissions: ['ManageGuild'],
  options: [{ StringChoices: { name: 'accion', description: 'Consultar Architect o solicitar un análisis persistente', required: false,
    choices: [['Consultar', 'consultar'], ['Analizar en segundo plano', 'analizar'], ['Guardar punto de restauración', 'copia']] } }],
  run: async (client, interaction) => {
    const denied = 'Necesitas el permiso Administrar servidor para abrir Architect.'
    if (!interaction.member?.permissions.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: denied, ephemeral: true })
    await interaction.deferReply({ ephemeral: true })
    try {
      const member = await interaction.guild.members.fetch({ user: interaction.user.id, force: true })
      if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) return interaction.editReply({ content: denied })
      if (!client.architect) return interaction.editReply({ content: 'Architect no está disponible en este momento.' })
      const action = interaction.options?.getString?.('accion')
      if (['analizar', 'copia'].includes(action)) {
        if (!client.jobs?.available()) return interaction.editReply({ content: 'Los trabajos no están disponibles. Puedes seguir consultando y editando Architect.' })
        const job = await client.jobs.submit({ guildId: interaction.guild.id, actorId: interaction.user.id,
          type: action === 'copia' ? 'architect.backup' : 'architect.snapshot', idempotencyKey: `discord-${interaction.id}` })
        const status = { queued: 'encolado', running: 'en curso', completed: 'completado', failed: 'fallido', cancelled: 'cancelado' }[job.status]
        return interaction.editReply({ content: `${action === 'copia' ? 'Punto de restauración' : 'Análisis'} ${status}. Consulta su estado en Architect. Referencia: ${job.id}${action === 'copia' ? ' Copia de canales, roles y permisos; no incluye mensajes ni configuración del bot.' : ''}`, allowedMentions: { parse: [] } })
      }
      const state = await client.architect.read(interaction.guild, interaction.user.id)
      const categories = state.snapshot.channels.filter(channel => channel.type === 4).length
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(obeyUi.limit(`Architect · ${interaction.guild.name}`, 256))
        .addFields({ name: 'Estructura actual', value: `${categories} categorías · ${state.snapshot.channels.length - categories} canales · ${state.snapshot.roles.length} roles` })
        .setFooter(obeyMeta.asFooter({ text: `Estructura consultada · ${state.snapshot.revision.slice(0, 12)}` }))
      if (state.draft) {
        const diff = diffBlueprint(state.draft.snapshot, state.draft.blueprint)
        embed.addFields({ name: `Tu borrador · revisión ${state.draft.draftRevision}`, value: `${diff.changes.length} cambios propuestos.${state.draftStale ? ' La estructura de Discord cambió desde ese borrador.' : ''}` })
      } else if (state.storageAvailable === false) embed.addFields({ name: 'Tu propuesta', value: 'El almacenamiento de borradores no está disponible. No se pudo consultar tu propuesta guardada.' })
      else embed.addFields({ name: 'Tu propuesta', value: 'Todavía no tienes un borrador guardado. Puedes diseñarlo desde el editor web.' })
      embed.setDescription(obeyUi.limit('Consulta categorías, canales y roles; edita una propuesta, revisa cambios y guarda puntos de restauración de estructura. La aplicación de nombres, temas y colores desde la web requiere un canary habilitado. La restauración sigue pendiente.', 4096))
      if (client.jobs) {
        try {
          const jobs = await client.jobs.list(interaction.guild.id, interaction.user.id)
          const labels = { queued: 'En cola', running: 'En curso', completed: 'Completado', failed: 'Falló', cancelled: 'Cancelado' }
          if (jobs.length) embed.addFields({ name: 'Tus trabajos recientes', value: jobs.slice(0, 3).map(job => `${job.type === 'architect.apply' ? 'Aplicación' : job.type === 'architect.backup' ? 'Copia' : 'Análisis'} · ${labels[job.status]} · ${job.progress.completed}/${job.progress.total} pasos`).join('\n') })
        } catch { embed.addFields({ name: 'Tus análisis', value: 'No se pudo consultar el historial de trabajos.' }) }
      }
      const components = []
      try {
        const url = new URL(process.env.DASHBOARD_BASE_URL)
        if (['http:', 'https:'].includes(url.protocol)) {
          url.pathname = `/architect/${interaction.guild.id}`; url.search = ''; url.hash = ''
          components.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel(obeyUi.plain('Abrir Architect')).setStyle(ButtonStyle.Link).setURL(url.href)))
        }
      } catch {}
      return interaction.editReply({ embeds: [embed], components, allowedMentions: { parse: [] } })
    } catch { return interaction.editReply({ content: 'No se pudo consultar la estructura o el borrador. Reintenta cuando el servicio esté disponible.' }) }
  },
}
