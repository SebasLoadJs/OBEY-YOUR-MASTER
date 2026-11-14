'use strict'
const { EmbedBuilder } = require('discord.js')
const { initBillingService } = require('../services/billing/billing')
const { registry } = require('../services/assets/registry')

function formatLimit(value) {
  return value === Infinity ? 'Ilimitado' : String(value)
}

function formatFeatureList(features) {
  const labels = {
    audioFilters: 'Filtros de audio',
    autoplay247: 'Autoplay / 24/7',
    customCanvas: 'Canvas V6 personalizado',
    antiNuke: 'Anti-Nuke',
    aiChat: 'IA Chat',
    priorityNodes: 'Nodos prioritarios',
  }
  const active = Object.entries(labels)
    .filter(([key]) => Boolean(features?.[key]))
    .map(([, label]) => label)
  return active.length > 0 ? active.join(', ') : 'Funciones base del servidor'
}

module.exports = {
  name: 'plan',
  category: 'Info',
  description: 'Consulta el plan y las ventajas de OBEY',
  guildOnly: true,
  cooldown: 5,
  run: async (client, interaction) => {
    const billing = client?.billing || initBillingService(client)
    const guildId = interaction.guildId || interaction.guild?.id
    const guildName = interaction.guild?.name || `Servidor ${guildId || 'Desconocido'}`
    const enabled = billing.isBillingEnabled(client)
    const current = billing.getGuildPlan(guildId, client)
    const tiers = billing.listTiers()

    const tierIcon = registry.markup(current.config.badgeKey)
    const statusIcon = enabled
      ? registry.markup('icon.info')
      : registry.markup('icon.success')

    const expiryText = current.expiresAt
      ? (current.expired
          ? `Vencido (<t:${Math.floor(new Date(current.expiresAt).getTime() / 1000)}:R>)`
          : `Vence <t:${Math.floor(new Date(current.expiresAt).getTime() / 1000)}:R>`)
      : 'Sin fecha de vencimiento'

    const summaryLines = tiers.map(t => {
      const icon = registry.markup(t.badgeKey)
      const isCurrent = t.id === current.tier ? ' **(Actual)**' : ''
      return `${icon} **${t.name}**${isCurrent} — Cola: \`${formatLimit(t.limits.maxQueue)}\` • Tickets: \`${formatLimit(t.limits.maxTickets)}\` • Listas: \`${formatLimit(t.limits.maxCustomLists)}\`\n> ${formatFeatureList(t.features)}`
    })

    const modeBanner = enabled
      ? `${statusIcon} **Sistema de planes activo:** se aplican los límites y ventajas del plan asignado.`
      : `${statusIcon} **Modo Abierto activo:** todas las funciones de OBEY están desbloqueadas temporalmente sin restricción de plan.`

    const embed = new EmbedBuilder()
      .setColor(current.config.color || '#a855f7')
      .setTitle(`${tierIcon} Plan de OBEY — ${guildName}`.slice(0, 256))
      .setDescription(modeBanner)
      .addFields(
        {
          name: 'Plan asignado al servidor',
          value: `${tierIcon} **${current.config.name}**${current.licenseKey ? `\nClave: \`${current.licenseKey}\`` : ''}\n${expiryText}`,
          inline: false,
        },
        {
          name: 'Planes disponibles (Free • Pro • VIP)',
          value: summaryLines.join('\n\n').slice(0, 1024),
          inline: false,
        }
      )
      .setFooter({ text: 'OBEY YOUR MASTER • Arquitectura de Planes' })

    return interaction.reply({
      embeds: [embed],
      ephemeral: true,
      allowedMentions: { parse: [] },
    })
  },
}
