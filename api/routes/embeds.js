'use strict'
const { EmbedBuilder, PermissionFlagsBits } = require('discord.js')
const { noStore } = require('../middleware')

const safeUrl = value => {
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) return null
  try {
    const u = new URL(value.trim())
    return ['https:', 'http:'].includes(u.protocol) ? u.toString() : null
  } catch {
    return null
  }
}

function registerEmbedsRoutes(app, client, { requireAuth, requireFreshGuildPermissions, canManageGuild }) {
  const access = (req, res, next) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guild.id)) return res.status(403).json({ error: 'no_permission' })
    req.embedGuild = guild
    return noStore(req, res, next)
  }

  const guarded = [requireAuth, requireFreshGuildPermissions, access]

  app.get('/api/guilds/:guildId/embeds/channels', ...guarded, (req, res) => {
    const guild = req.embedGuild
    const channels = [...guild.channels.cache.values()]
      .filter(c => c.type === 0)
      .sort((a, b) => a.position - b.position)
      .map(c => ({ id: c.id, name: c.name }))
    res.json({ ok: true, channels })
  })

  app.post('/api/guilds/:guildId/embeds/send', ...guarded, async (req, res) => {
    const guild = req.embedGuild
    const { channelId, title, description, color, footer, imageUrl } = req.body || {}
    const channel = typeof channelId === 'string' ? guild.channels.cache.get(channelId) : null
    if (!channel || channel.type !== 0) return res.status(400).json({ error: 'invalid_channel' })

    const me = guild.members.me || (await guild.members.fetchMe().catch(() => null))
    const perms = me ? channel.permissionsFor(me) : null
    if (!perms?.has(PermissionFlagsBits.SendMessages) || !perms?.has(PermissionFlagsBits.EmbedLinks)) {
      return res.status(403).json({ error: 'missing_bot_permissions' })
    }

    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 256) : ''
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 4000) : ''
    if (!cleanTitle && !cleanDesc) return res.status(400).json({ error: 'empty_embed' })

    const embed = new EmbedBuilder()
    if (cleanTitle) embed.setTitle(cleanTitle)
    if (cleanDesc) embed.setDescription(cleanDesc)
    if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
      embed.setColor(color.trim())
    } else {
      embed.setColor('#f43f5e')
    }
    if (typeof footer === 'string' && footer.trim()) {
      embed.setFooter({ text: footer.trim().slice(0, 200) })
    }
    const validImage = safeUrl(imageUrl)
    if (validImage) embed.setImage(validImage)

    const sent = await channel.send({ embeds: [embed] })
    res.json({ ok: true, messageId: sent.id })
  })
}

module.exports = { registerEmbedsRoutes }
