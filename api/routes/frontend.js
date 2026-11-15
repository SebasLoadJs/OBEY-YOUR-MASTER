const { readFreshGuilds } = require('../permissions')
const { canManageGuild } = require('../../bot/runtime/permissions')

const snowflake = value => typeof value === 'string' && /^\d{17,20}$/.test(value)
const imageHash = value => typeof value === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(value)

// Express only serves the authenticated panel context JSON and legacy /app redirect.
// All frontend pages, RSC payloads, and static assets are served by Next.js.
module.exports = (app, client, { requireAuth, fetchGuilds }) => {
  app.get('/api/panel/context', requireAuth, async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    let user
    try { user = await readFreshGuilds(req, fetchGuilds, { maxAgeMs: 60000 }) }
    catch (error) { return res.status(error.code === 'not_authenticated' ? 401 : 503).json({ error: error.code === 'not_authenticated' ? 'not_authenticated' : 'permissions_unavailable' }) }
    const manageable = user.guilds.filter(guild => snowflake(guild.id) && client.guilds.cache.has(guild.id) && canManageGuild(user, guild.id))
    return res.json({
      user: { id: user.id, name: String(user.global_name || user.username || 'Usuario').slice(0, 80),
        avatarUrl: snowflake(user.id) && imageHash(user.avatar) ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` : null },
      guilds: manageable.map(item => {
        const guild = client.guilds.cache.get(item.id)
        const musicState = client.music?.getState?.(item.id)
        return { id: item.id, name: String(guild.name || item.name || 'Servidor').slice(0, 100),
          iconUrl: imageHash(item.icon) ? `https://cdn.discordapp.com/icons/${item.id}/${item.icon}.png?size=128` : null,
          memberCount: Number.isSafeInteger(guild.memberCount) ? guild.memberCount : null,
          playing: Boolean(musicState?.currentTrack) }
      }).sort((a, b) => a.name.localeCompare(b.name)),
      csrfToken: req.session.csrfToken || res.locals.csrfToken,
    })
  })

  app.get(['/app', '/app/'], (req, res) => {
    const search = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''
    return res.redirect(302, `/panel${search}`)
  })
}
