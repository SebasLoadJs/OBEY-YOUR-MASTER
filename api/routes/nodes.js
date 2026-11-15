'use strict'
const { noStore } = require('../middleware')

/**
 * Registers Lavalink/NyxLink node inspection and selection routes for a guild.
 */
function registerNodesRoutes(app, client, { canManageGuild, requireAuth, requireFreshGuildPermissions }) {
  function access(req, res, next) {
    noStore(req, res, () => {
      if (!client.guilds.cache.has(req.params.guildId)) return res.status(404).json({ error: 'guild_not_found' })
      if (!canManageGuild(req.session.user, req.params.guildId)) return res.status(403).json({ error: 'no_permission' })
      if (!client.music?.getNodes) return res.status(503).json({ error: 'nodes_unavailable' })
      next()
    })
  }

  app.get('/nodes/:guildId', requireAuth, requireFreshGuildPermissions, access, (req, res) => {
    res.redirect(302, `/panel/?server=${encodeURIComponent(req.params.guildId)}&view=nodes`)
  })

  app.get('/api/player/:guildId/nodes', requireAuth, requireFreshGuildPermissions, access, (req, res) => {
    void client.nodePool?.measurePings?.(false).catch(() => {})
    res.json(client.music.getNodes(req.params.guildId))
  })

  app.post('/api/player/:guildId/nodes', requireAuth, requireFreshGuildPermissions, access, async (req, res) => {
    if (
      !req.body ||
      typeof req.body.nodeId !== 'string' ||
      Object.keys(req.body).some(key => !['nodeId', '_csrf'].includes(key))
    ) {
      return res.status(400).json({ error: 'invalid_node_selection' })
    }

    try {
      return res.json(await client.music.setNodePreference(req.params.guildId, req.body.nodeId))
    } catch (error) {
      const known = ['node_not_available', 'node_unavailable', 'nodes_unavailable', 'node_change_failed']
      return res
        .status(error.message === 'node_not_available' ? 400 : 503)
        .json({ error: known.includes(error.message) ? error.message : 'node_change_failed' })
    }
  })
}

module.exports = { registerNodesRoutes }
