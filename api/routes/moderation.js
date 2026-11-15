'use strict'
const Moderation = require('../../database/schemas/ModerationSchema')
const { readAutoMod, saveAutoMod } = require('../../services/moderation/automod')
const { noStore } = require('../middleware')

function registerModerationRoutes(app, client, { requireAuth, requireFreshGuildPermissions, canManageGuild }) {
  const access = (req, res, next) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guild.id)) return res.status(403).json({ error: 'no_permission' })
    req.modGuild = guild
    return noStore(req, res, next)
  }

  const guarded = [requireAuth, requireFreshGuildPermissions, access]

  app.get('/api/guilds/:guildId/moderation/cases', ...guarded, async (req, res) => {
    const guildId = req.modGuild.id
    const cases = client._dbReady
      ? await Moderation.find({ guildId }).sort({ createdAt: -1 }).limit(50).lean().catch(() => [])
      : []
    const automod = readAutoMod(client, guildId)
    res.json({ ok: true, cases, automod })
  })

  app.post('/api/guilds/:guildId/moderation/cases/:caseId/revoke', ...guarded, async (req, res) => {
    const guildId = req.modGuild.id
    const caseId = Number(req.params.caseId)
    if (!Number.isSafeInteger(caseId) || caseId < 1) {
      return res.status(400).json({ error: 'invalid_case_id' })
    }
    const updated = await Moderation.findOneAndUpdate(
      { guildId, caseId, active: true },
      {
        $set: {
          active: false,
          removedBy: req.session.user.id,
          removedAt: new Date(),
          removalReason: String(req.body?.reason || 'Revocado desde el panel web').slice(0, 250),
        },
      },
      { new: true }
    ).lean()
    if (!updated) return res.status(404).json({ error: 'case_not_found' })
    res.json({ ok: true, case: updated })
  })

  app.put('/api/guilds/:guildId/moderation/automod', ...guarded, async (req, res) => {
    const guildId = req.modGuild.id
    const automod = await saveAutoMod(client, guildId, req.body)
    res.json({ ok: true, automod })
  })
}

module.exports = { registerModerationRoutes }
