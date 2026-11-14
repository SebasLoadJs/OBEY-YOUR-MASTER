'use strict'
const { ConfigurationError, welcomeSettingsForm } = require('../../services/welcome/index.js')
const { localeFor, normalizeLocale } = require('../../services/i18n')
const { noStore } = require('../middleware')

function registerConfigRoutes(app, client, { requireAuth, requireFreshGuildPermissions, canManageGuild }) {
  const access = (req, res, next) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guild.id)) return res.status(403).json({ error: 'no_permission' })
    if (!client.welcomeConfiguration) return res.status(503).json({ error: 'configuration_storage' })
    if (req.params.moduleId && req.params.moduleId !== 'welcome') return res.status(404).json({ error: 'configuration_not_found' })
    req.configurationGuild = guild
    return noStore(req, res, next)
  }

  const guarded = [requireAuth, requireFreshGuildPermissions, access]
  const ctx = req => ({ guildId: req.configurationGuild.id, actorId: req.session.user.id })
  const svc = () => client.welcomeConfiguration
  const lang = guildId => (normalizeLocale(localeFor(client, guildId)) === 'en' ? 'en' : 'es')

  const failure = err => ({
    error: err instanceof ConfigurationError ? err.code : 'configuration_storage',
    ...(err instanceof ConfigurationError && err.accessRevoked ? { accessRevoked: true } : {}),
    ...(err instanceof ConfigurationError && err.fields.length ? { fields: err.fields } : {}),
  })

  const wrap = fn => async (req, res) => {
    try {
      return await fn(req, res)
    } catch (err) {
      const code = err instanceof ConfigurationError ? err.code : 'configuration_storage'
      if (code === 'configuration_conflict') {
        try {
          return res.status(409).json({ error: code, current: await svc().read(ctx(req)) })
        } catch (currErr) {
          const c = currErr instanceof ConfigurationError ? currErr.code : 'configuration_storage'
          return res.status({ configuration_permissions: 403, configuration_not_found: 404 }[c] || 503).json(failure(currErr))
        }
      }
      const status = { invalid_configuration: 400, configuration_permissions: 403, configuration_not_found: 404 }[code] || 503
      return res.status(status).json(failure(err))
    }
  }

  app.get('/api/guilds/:guildId/modules', ...guarded, (req, res) =>
    res.json({
      modules: client.modules.list().map(m => ({
        id: m.id,
        version: m.version,
        capabilities: m.capabilities,
        configuration: m.configuration || null,
        permissions: Object.keys(m.permissions).map(name => client.modules.resolveCapability(m.id, name)),
      })),
    })
  )

  app.get('/api/guilds/:guildId/modules/:moduleId/editor', ...guarded, wrap(async (req, res) => {
    const [configuration, destinations] = await Promise.all([svc().read(ctx(req)), svc().channels(ctx(req))])
    res.json({ configuration, channels: destinations.channels, form: welcomeSettingsForm(lang(req.configurationGuild.id)) })
  }))

  app.get('/configuration/:guildId/:moduleId', ...guarded, (req, res) => {
    const view = req.params.moduleId === 'welcome' ? 'welcome' : 'configuration'
    res.redirect(302, `/panel/?server=${encodeURIComponent(req.configurationGuild.id)}&view=${view}`)
  })

  app.get('/api/guilds/:guildId/modules/:moduleId/config', ...guarded, wrap(async (req, res) => res.json(await svc().read(ctx(req)))))
  app.get('/api/guilds/:guildId/modules/:moduleId/channels', ...guarded, wrap(async (req, res) => res.json(await svc().channels(ctx(req)))))
  app.put('/api/guilds/:guildId/modules/:moduleId/draft', ...guarded, wrap(async (req, res) => res.json(await svc().saveDraft(ctx(req), req.body))))
  app.post('/api/guilds/:guildId/modules/:moduleId/preview', ...guarded, wrap(async (req, res) => res.json(await svc().preview(ctx(req), req.body))))
  app.post('/api/guilds/:guildId/modules/:moduleId/publish', ...guarded, wrap(async (req, res) => res.json(await svc().publish(ctx(req), req.body))))
}

module.exports = { registerConfigRoutes }
