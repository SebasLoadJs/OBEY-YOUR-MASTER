'use strict'
const { EmbedBuilder } = require('discord.js')
const baseConfig = require('../../config/config.json')
const { initBillingService } = require('../../services/billing/billing')
const { registry } = require('../../services/assets/registry')

function isBotOwner(client, userId) {
  if (!userId) return false
  const id = String(userId)
  const cfg = client?.config || baseConfig
  const ownerList = [
    ...(Array.isArray(cfg?.ownerIDS) ? cfg.ownerIDS : []),
    ...(Array.isArray(baseConfig?.ownerIDS) ? baseConfig.ownerIDS : []),
    cfg?.ownerid,
    baseConfig?.ownerid,
  ].filter(Boolean).map(String)
  return ownerList.includes(id)
}

module.exports = {
  name: 'license',
  category: 'Owner',
  description: 'Gestiona licencias y planes de servidores',
  cooldown: 2,
  options: [
    {
      StringChoices: {
        name: 'action',
        description: 'Acción a ejecutar sobre la licencia',
        required: true,
        choices: [
          ['Ver estado', 'status'],
          ['Asignar plan', 'grant'],
          ['Revocar a Free', 'revoke'],
        ],
      },
    },
    {
      StringChoices: {
        name: 'tier',
        description: 'Plan objetivo (Free, Pro o VIP)',
        required: false,
        choices: [
          ['Free', 'free'],
          ['Pro', 'pro'],
          ['VIP', 'vip'],
        ],
      },
    },
    {
      String: {
        name: 'guild_id',
        description: 'ID del servidor (por defecto el actual)',
        required: false,
      },
    },
    {
      Integer: {
        name: 'days',
        description: 'Días de duración (vacío o 0 = permanente)',
        required: false,
      },
    },
  ],
  run: async (client, interaction) => {
    const actorId = interaction.user?.id || interaction.member?.id
    if (!isBotOwner(client, actorId)) {
      return interaction.reply({
        content: `${registry.markup('icon.lock')} **Acceso denegado:** este comando es exclusivo del propietario de OBEY.`,
        ephemeral: true,
        allowedMentions: { parse: [] },
      })
    }

    const action = interaction.options.getString('action')
    const requestedTier = interaction.options.getString('tier')
    const targetGuildId = interaction.options.getString('guild_id') || interaction.guildId || interaction.guild?.id
    const days = interaction.options.getInteger('days')

    if (!targetGuildId) {
      return interaction.reply({
        content: `${registry.markup('icon.error')} Debes indicar un \`guild_id\` válido o ejecutar el comando en un servidor.`,
        ephemeral: true,
        allowedMentions: { parse: [] },
      })
    }

    const billing = client?.billing || initBillingService(client)
    const enabled = billing.isBillingEnabled(client)

    let plan
    let titleAction = 'Estado de licencia'

    if (action === 'grant') {
      const targetTier = requestedTier || 'pro'
      plan = billing.setGuildPlan(targetGuildId, {
        tier: targetTier,
        days,
        activatedBy: actorId,
        notes: `Asignado vía /owner license por ${actorId}`,
      }, client)
      titleAction = `Plan ${plan.config.name} asignado`
    } else if (action === 'revoke') {
      plan = billing.setGuildPlan(targetGuildId, {
        tier: 'free',
        days: null,
        activatedBy: actorId,
        notes: `Revocado a Free vía /owner license por ${actorId}`,
      }, client)
      titleAction = 'Licencia revocada a Free'
    } else {
      plan = billing.getGuildPlan(targetGuildId, client)
    }

    const badge = registry.markup(plan.config.badgeKey)
    const statusIcon = registry.markup('icon.success')
    const expiryLabel = plan.expiresAt
      ? `<t:${Math.floor(new Date(plan.expiresAt).getTime() / 1000)}:F>${plan.expired ? ' *(vencido)*' : ''}`
      : 'Permanente / Sin vencimiento'

    const embed = new EmbedBuilder()
      .setColor(plan.config.color || '#a855f7')
      .setTitle(`${statusIcon} ${titleAction}`.slice(0, 256))
      .addFields(
        { name: 'Servidor', value: `\`${plan.guildId}\``, inline: true },
        { name: 'Plan efectivo', value: `${badge} **${plan.config.name}** (\`${plan.tier}\`)`, inline: true },
        { name: 'Estado del gate', value: enabled ? 'Activo (`enabled: true`)' : 'En reposo (`enabled: false`)', inline: true },
        { name: 'Clave de licencia', value: plan.licenseKey ? `\`${plan.licenseKey}\`` : 'Ninguna', inline: true },
        { name: 'Vencimiento', value: expiryLabel, inline: true }
      )
      .setFooter({ text: 'OBEY Owner Licensing' })

    return interaction.reply({
      embeds: [embed],
      ephemeral: true,
      allowedMentions: { parse: [] },
    })
  },
}
