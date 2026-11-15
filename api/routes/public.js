'use strict'
const { getPublicFeatures, loadConfig } = require('../../config')

const CATEGORY_LABELS = {
  music: 'Música',
  moderation: 'Moderación',
  admin: 'Admin',
  config: 'Configuración',
  economy: 'Economía',
  rank: 'Niveles',
  welcome: 'Bienvenida',
  ticket: 'Tickets',
  birthday: 'Cumpleaños',
  giveaway: 'Sorteos',
  playlist: 'Playlists',
  favoritos: 'Favoritos',
  favorites: 'Favoritos',
  soundboard: 'Soundboard',
  anime: 'Anime',
  fun: 'Diversión',
  info: 'Información',
  invites: 'Invitaciones',
  owner: 'Owner',
  general: 'General',
}

const OPTION_TYPE_NUMBERS = {
  User: 6,
  Integer: 4,
  String: 3,
  StringAutocomplete: 3,
  StringChoices: 3,
  IntChoices: 4,
  Channel: 7,
  Role: 8,
  Boolean: 5,
  Number: 10,
}

function normalizeCategory(raw, rootName) {
  const cleaned = String(raw || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .trim()
  const key = (cleaned && cleaned.toLowerCase() !== 'general' ? cleaned : rootName || cleaned || 'general').toLowerCase()
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key]
  if (!cleaned) return 'General'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

function unwrapCommandOption(opt) {
  if (!opt || typeof opt !== 'object') return null
  if (typeof opt.name === 'string' && opt.name.trim()) {
    return {
      name: opt.name.trim(),
      description: String(opt.description || ''),
      type: Number.isFinite(opt.type) ? opt.type : 3,
      required: Boolean(opt.required),
    }
  }
  for (const [wrapperKey, payload] of Object.entries(opt)) {
    if (payload && typeof payload === 'object' && typeof payload.name === 'string' && payload.name.trim()) {
      return {
        name: payload.name.trim().replace(/\s+/g, '_').toLowerCase(),
        description: String(payload.description || ''),
        type: OPTION_TYPE_NUMBERS[wrapperKey] || 3,
        required: payload.required !== false && wrapperKey === 'StringAutocomplete' ? true : Boolean(payload.required),
      }
    }
  }
  return null
}

function collectCommands(client) {
  const slash = client?.slashCommands
  const all = client?.allCommands
  const byFullKey = new Map()
  if (slash && typeof slash.entries === 'function') {
    for (const [key, cmd] of slash.entries()) {
      byFullKey.set(String(key).toLowerCase(), cmd)
    }
  }

  const entries = []
  if (Array.isArray(all) && all.length > 0) {
    for (const root of all) {
      if (!root?.name) continue
      const rootOpts = Array.isArray(root.options) ? root.options : []
      const hasSubcommands = rootOpts.some(o => o && (o.type === 1 || o.type === 2))
      if (!hasSubcommands) {
        const meta = byFullKey.get(`normal${String(root.name).toLowerCase()}`) || byFullKey.get(String(root.name).toLowerCase())
        entries.push({
          name: root.name,
          description: root.description || meta?.description || '',
          category: normalizeCategory(meta?.category, root.name),
          options: rootOpts.map(unwrapCommandOption).filter(Boolean),
        })
        continue
      }

      for (const opt of rootOpts) {
        if (!opt?.name) continue
        if (opt.type === 1) {
          const leafKey = `${String(root.name).toLowerCase()}${String(opt.name).toLowerCase()}`
          const meta = byFullKey.get(leafKey)
          entries.push({
            name: `${root.name} ${opt.name}`,
            description: opt.description || meta?.description || '',
            category: normalizeCategory(meta?.category, root.name),
            options: Array.isArray(opt.options) ? opt.options.map(unwrapCommandOption).filter(Boolean) : [],
          })
        } else if (opt.type === 2 && Array.isArray(opt.options)) {
          for (const sub of opt.options) {
            if (!sub?.name) continue
            const leafKey = `${String(root.name).toLowerCase()}${String(sub.name).toLowerCase()}`
            const meta = byFullKey.get(leafKey)
            entries.push({
              name: `${root.name} ${opt.name} ${sub.name}`,
              description: sub.description || meta?.description || '',
              category: normalizeCategory(meta?.category, root.name),
              options: Array.isArray(sub.options) ? sub.options.map(unwrapCommandOption).filter(Boolean) : [],
            })
          }
        }
      }
    }
  } else if (slash && typeof slash.values === 'function') {
    for (const cmd of slash.values()) {
      const data = cmd?.data?.toJSON ? cmd.data.toJSON() : cmd
      if (!data?.name) continue
      entries.push({
        name: data.name,
        description: data.description || '',
        category: normalizeCategory(cmd.category, data.name),
        options: Array.isArray(data.options) ? data.options.map(unwrapCommandOption).filter(Boolean) : [],
      })
    }
  }

  return entries
}

/**
 * Registers public API endpoints consumed by the web frontend and healthchecks.
 */
function registerPublicRoutes(app, client) {
  app.get('/api/public/features', (req, res) => {
    res.json(getPublicFeatures(loadConfig()))
  })

  app.get('/api/public/health', (req, res) => {
    const cfg = loadConfig()
    const guilds = client?.guilds?.cache?.size ?? 0
    const users = client?.guilds?.cache?.reduce((acc, g) => acc + (g?.memberCount || 0), 0) ?? 0
    const players = client?.music?.manager?.players?.size ?? client?.manager?.players?.size ?? 0
    const botId = client?.user?.id || process.env.BOT_CLIENT_ID || null
    const supportServer = String(process.env.SUPPORT_SERVER || cfg?.info?.supportServer || 'https://discord.gg/NaNXXUDsTU').trim()
    const githubUrl = String(process.env.PROJECT_REPOSITORY_URL || cfg?.info?.github || 'https://github.com/SebasLoadJs').trim()
    const inviteUrl = String(
      process.env.BOT_INVITE_URL
      || cfg?.info?.invite
      || (botId ? `https://discord.com/oauth2/authorize?client_id=${botId}&permissions=8&scope=bot%20applications.commands` : '')
    ).trim() || null
    const ready = Boolean(client?.isReady?.() ?? client?.readyAt)
    const wsPing = Number(client?.ws?.ping)
    const pingMs = Number.isFinite(wsPing) && wsPing >= 0 ? Math.round(wsPing) : null
    const database = Boolean(client?._dbReady)
    const audioNodes = client?.nodePool?.view?.('public')?.nodes || []
    const slashRootsCount = Array.isArray(client?.allCommands) ? client.allCommands.length : 0
    const publicCommands = collectCommands(client).filter(item => item.category !== 'Owner')
    const commandsCount = Array.isArray(client?.allCommands) && client.allCommands.length > 0
      ? publicCommands.length
      : (client?.slashCommands?.size ?? 0)

    res.json({
      ok: true,
      ready,
      guilds,
      users,
      players,
      uptimeSeconds: Math.floor(process.uptime()),
      botId,
      botName: client?.user?.username || 'OBEY YOUR MASTER',
      avatarUrl: typeof client?.user?.displayAvatarURL === 'function'
        ? client.user.displayAvatarURL({ extension: 'png', size: 256, forceStatic: false })
        : null,
      pingMs,
      database,
      commandsCount,
      slashRootsCount,
      audioNodes,
      supportServer,
      githubUrl,
      inviteUrl,
    })
  })

  app.get('/api/public/commands', (req, res) => {
    const entries = collectCommands(client).filter(item => item.category !== 'Owner')
    res.json({ total: entries.length, commands: entries })
  })

  app.get('/api/public/leaderboard/:guildId', async (req, res) => {
    const guildId = req.params.guildId
    if (!/^\d{17,20}$/.test(String(guildId || ''))) {
      return res.status(400).json({ error: 'invalid_guild' })
    }
    const guild = client?.guilds?.cache?.get(guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })

    const Ranking = require('../../database/schemas/RankingSchema')
    const Economy = require('../../database/schemas/EconomySchema')

    const resolveMember = userId => {
      const member = guild.members?.cache?.get(userId)
      return {
        userId,
        name: member?.displayName || member?.user?.username || `Usuario ${String(userId).slice(-4)}`,
        avatarUrl: typeof member?.user?.displayAvatarURL === 'function'
          ? member.user.displayAvatarURL({ extension: 'png', size: 64, forceStatic: true })
          : null,
      }
    }

    const [rankDocs, econDocs] = client._dbReady
      ? await Promise.all([
          Ranking.find({ recordKey: new RegExp(`^${guildId}-\\d{17,20}$`) }).lean().catch(() => []),
          Economy.find({ guildId }).lean().catch(() => []),
        ])
      : [[], []]

    const ranking = rankDocs
      .map(doc => {
        const userId = String(doc.recordKey).split('-')[1]
        const level = Number(doc.level || 0)
        const points = Number(doc.points || doc.xp || 0)
        return { ...resolveMember(userId), level, points }
      })
      .sort((a, b) => (b.level - a.level) || (b.points - a.points))
      .slice(0, 25)

    const economy = econDocs
      .map(doc => {
        const coins = Number(doc.coins || 0)
        const bank = Number(doc.bank || 0)
        return { ...resolveMember(doc.userId), coins, bank, total: coins + bank }
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 25)

    res.json({
      ok: true,
      guild: {
        id: guild.id,
        name: guild.name,
        iconUrl: typeof guild.iconURL === 'function' ? guild.iconURL({ extension: 'png', size: 128, forceStatic: true }) : null,
      },
      ranking,
      economy,
    })
  })
}

module.exports = { registerPublicRoutes, collectCommands, unwrapCommandOption }
