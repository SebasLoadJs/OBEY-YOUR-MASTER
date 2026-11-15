'use strict'
const Ticket = require('../../database/schemas/TicketSchema')
const { noStore } = require('../middleware')

const snowflake = v => (typeof v === 'string' && /^\d{17,20}$/.test(v) ? v : '')

function normalizeTicketConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  return {
    enabled: Boolean(src.enabled),
    categoryId: snowflake(src.categoryId),
    staffRoleId: snowflake(src.staffRoleId),
    panelChannelId: snowflake(src.panelChannelId),
    title: String(src.title || 'Soporte').slice(0, 120),
    description: String(src.description || 'Pulsa el botón para abrir un ticket con el equipo.').slice(0, 500),
  }
}

function registerTicketsRoutes(app, client, { requireAuth, requireFreshGuildPermissions, canManageGuild }) {
  const access = (req, res, next) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guild.id)) return res.status(403).json({ error: 'no_permission' })
    req.ticketGuild = guild
    return noStore(req, res, next)
  }

  const guarded = [requireAuth, requireFreshGuildPermissions, access]

  app.get('/api/guilds/:guildId/tickets', ...guarded, async (req, res) => {
    const guild = req.ticketGuild
    const tickets = client._dbReady
      ? await Ticket.find({ guildId: guild.id }).sort({ createdAt: -1 }).limit(50).lean().catch(() => [])
      : []
    const config = normalizeTicketConfig(client.settings?.get?.(guild.id, 'tickets'))
    const channels = [...guild.channels.cache.values()]
      .filter(c => c.type === 0 || c.type === 4)
      .sort((a, b) => a.position - b.position)
      .map(c => ({ id: c.id, name: c.name, type: c.type }))
    const roles = [...guild.roles.cache.values()]
      .filter(r => r.id !== guild.id && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => ({ id: r.id, name: r.name }))
    res.json({ ok: true, tickets, config, channels, roles })
  })

  app.put('/api/guilds/:guildId/tickets/config', ...guarded, async (req, res) => {
    const guildId = req.ticketGuild.id
    const config = normalizeTicketConfig(req.body)
    if (client.settings?.set) {
      await Promise.resolve(client.settings.set(guildId, config, 'tickets'))
    }
    res.json({ ok: true, config })
  })
}

module.exports = { registerTicketsRoutes }
