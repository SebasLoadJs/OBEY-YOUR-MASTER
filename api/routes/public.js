'use strict'
const { getPublicFeatures, loadConfig } = require('../../config')

/**
 * Registers public API endpoints consumed by the web frontend and healthchecks.
 */
function registerPublicRoutes(app, client) {
  app.get('/api/public/features', (req, res) => {
    res.json(getPublicFeatures(loadConfig()))
  })

  app.get('/api/public/health', (req, res) => {
    const guilds = client?.guilds?.cache?.size ?? 0
    const ready = Boolean(client?.isReady?.() ?? client?.readyAt)
    res.json({
      ok: true,
      ready,
      guilds,
      uptimeSeconds: Math.floor(process.uptime()),
    })
  })

  app.get('/api/public/commands', (req, res) => {
    const entries = []
    const slash = client?.slashCommands
    if (slash && typeof slash.values === 'function') {
      for (const cmd of slash.values()) {
        const data = cmd?.data?.toJSON ? cmd.data.toJSON() : cmd
        if (!data?.name) continue
        entries.push({
          name: data.name,
          description: data.description || '',
          category: cmd.category || 'general',
          options: Array.isArray(data.options)
            ? data.options.map(opt => ({ name: opt.name, description: opt.description || '', type: opt.type }))
            : [],
        })
      }
    }
    res.json({ total: entries.length, commands: entries })
  })
}

module.exports = { registerPublicRoutes }
