const express = require('express')
const fs = require('node:fs')
const path = require('node:path')
const { readFreshGuilds } = require('../permissions')
const { canManageGuild } = require('../../bot/runtime/permissions')

const snowflake = value => typeof value === 'string' && /^\d{17,20}$/.test(value)
const imageHash = value => typeof value === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(value)

module.exports = (app, client, { requireAuth, fetchGuilds, directory = path.join(__dirname, '..', '..', 'frontend/out') }) => {
  app.get('/api/panel/context', requireAuth, async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    let user
    try { user = await readFreshGuilds(req, fetchGuilds) }
    catch (error) { return res.status(error.code === 'not_authenticated' ? 401 : 503).json({ error: error.code === 'not_authenticated' ? 'not_authenticated' : 'permissions_unavailable' }) }
    const manageable = user.guilds.filter(guild => snowflake(guild.id) && client.guilds.cache.has(guild.id) && canManageGuild(user, guild.id))
    return res.json({
      user: { id: user.id, name: String(user.global_name || user.username || 'Usuario').slice(0, 80),
        avatarUrl: snowflake(user.id) && imageHash(user.avatar) ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64` : null },
      guilds: manageable.map(item => {
        const guild = client.guilds.cache.get(item.id)
        return { id: item.id, name: String(guild.name || item.name || 'Servidor').slice(0, 100),
          iconUrl: imageHash(item.icon) ? `https://cdn.discordapp.com/icons/${item.id}/${item.icon}.png?size=128` : null,
          memberCount: Number.isSafeInteger(guild.memberCount) ? guild.memberCount : null }
      }).sort((a, b) => a.name.localeCompare(b.name)),
      csrfToken: req.session.csrfToken || res.locals.csrfToken,
    })
  })

  // Only built assets and exported pages are public routes. Source,
  // package files and private configuration never become a static directory.
  app.use('/_next', express.static(path.join(directory, '_next'), { index: false, dotfiles: 'deny', immutable: true, maxAge: '1y' }),
    (_req, res) => res.status(404).end())
  app.get('/', (_req, res) => {
    const landing = path.join(__dirname, '..', '..', 'frontend', 'public', 'index.html')
    const fallback = path.join(directory, 'index.html')
    return res.sendFile(fs.existsSync(landing) ? landing : fallback, { cacheControl: false })
  })
  app.get(['/commands', '/commands/'], (_req, res) => {
    const page = path.join(directory, 'commands', 'index.html')
    if (!fs.existsSync(page)) return res.status(503).send('Comandos en actualización.')
    return res.sendFile(page, { cacheControl: false })
  })
  app.get(['/status', '/status/'], (_req, res) => {
    const page = path.join(directory, 'status', 'index.html')
    if (!fs.existsSync(page)) return res.status(503).send('Estado en actualización.')
    return res.sendFile(page, { cacheControl: false })
  })
  app.get(['/panel', '/panel/'], requireAuth, (_req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    const page = path.join(directory, 'panel', 'index.html')
    if (!fs.existsSync(page)) return res.status(503).send('El panel se está actualizando. <a href="/dashboard">Abrir servidores</a>.')
    return res.sendFile(page, { cacheControl: false })
  })
  app.get(['/app', '/app/'], (req, res) => {
    const search = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : ''
    return res.redirect(302, `/panel/${search}`)
  })
}
