const express = require('express')
const fs = require('node:fs')
const path = require('node:path')
const { readFreshGuilds } = require('../permissions')
const { canManageGuild } = require('../../bot/runtime/permissions')

const snowflake = value => typeof value === 'string' && /^\d{17,20}$/.test(value)
const imageHash = value => typeof value === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(value)
const safeExportText = value => typeof value === 'string' && /^(?:index|__next\.[A-Za-z0-9_.-]+)\.txt$/.test(value)

function sendExportText(directory, subdir, filename, res) {
  if (!safeExportText(filename)) return res.status(404).end()
  const base = subdir ? path.join(directory, subdir) : directory
  const target = path.join(base, filename)
  if (!target.startsWith(base + path.sep) || !fs.existsSync(target)) return res.status(404).end()
  res.set('Cache-Control', 'public, max-age=300')
  res.type('text/plain; charset=utf-8')
  return res.sendFile(target, { cacheControl: false })
}

module.exports = (app, client, { requireAuth, fetchGuilds, directory = path.join(__dirname, '..', '..', 'frontend/out') }) => {
  app.get('/api/panel/context', requireAuth, async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    let user
    try { user = await readFreshGuilds(req, fetchGuilds, { maxAgeMs: 10000 }) }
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

  app.get('/favicon.ico', (_req, res) => {
    const candidates = [
      path.join(directory, 'wild-joker.png'),
      path.join(__dirname, '..', '..', 'frontend', 'public', 'wild-joker.png'),
      path.join(directory, 'bot.png'),
      path.join(__dirname, '..', '..', 'frontend', 'public', 'bot.png'),
    ]
    const icon = candidates.find(candidate => fs.existsSync(candidate)) || null
    if (!icon) return res.status(204).end()
    res.set('Cache-Control', 'public, max-age=86400')
    return res.type('image/png').sendFile(icon, { cacheControl: false })
  })

  app.get('/:exportText', (req, res, next) => {
    if (!safeExportText(req.params.exportText)) return next()
    return sendExportText(directory, '', req.params.exportText, res)
  })
  app.get('/commands/:exportText', (req, res, next) => {
    if (!safeExportText(req.params.exportText)) return next()
    return sendExportText(directory, 'commands', req.params.exportText, res)
  })
  app.get('/status/:exportText', (req, res, next) => {
    if (!safeExportText(req.params.exportText)) return next()
    return sendExportText(directory, 'status', req.params.exportText, res)
  })
  app.get('/panel/:exportText', requireAuth, (req, res, next) => {
    if (!safeExportText(req.params.exportText)) return next()
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    return sendExportText(directory, 'panel', req.params.exportText, res)
  })

  app.get('/', (_req, res) => {
    const page = path.join(directory, 'index.html')
    const fallback = path.join(__dirname, '..', '..', 'frontend', 'public', 'index.html')
    return res.sendFile(fs.existsSync(page) ? page : fallback, { cacheControl: false })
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
