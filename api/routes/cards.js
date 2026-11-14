'use strict'
const express = require('express')
const { PermissionFlagsBits } = require('discord.js')
const { AssetError, SLOTS } = require('../../services/cards/assets')
const { MAX_IMAGE_BYTES } = require('../../services/cards/media')
const { renderConfiguredWelcomeCard, renderConfiguredLeaveCard } = require('../../services/cards/index')
const { renderWelcomeMessage } = require('../../services/welcome/message')
const { welcomeMessage } = require('../../services/config/welcome')
const { noStore } = require('../middleware')

function registerCardsRoutes(app, client, { requireAuth, requireFreshGuildPermissions, canManageGuild }) {
  let uploads = 0
  const errCode = err => (err instanceof AssetError ? err.code : 'asset_storage')
  const respond = (res, err) => {
    const name = err.type === 'entity.too.large' ? 'asset_too_large' : errCode(err)
    const status = {
      invalid_asset_request: 400,
      invalid_card_image: 422,
      asset_permissions: 403,
      asset_not_found: 404,
      asset_conflict: 409,
      asset_in_use: 409,
      asset_limit: 409,
      asset_too_large: 413,
      asset_request_cancelled: 409,
    }[name] || 503
    return res.status(status).json({ error: name })
  }

  const wrap = fn => async (req, res) => {
    try {
      await fn(req, res)
    } catch (err) {
      if (!res.destroyed && !res.headersSent) respond(res, err)
    } finally {
      req.releaseCardUpload?.()
    }
  }

  async function actor(req) {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild || !canManageGuild(req.session.user, guild.id)) throw new AssetError('asset_permissions')
    const member = await guild.members.fetch({ user: req.session.user.id, force: true }).catch(() => null)
    if (!member || member.id !== req.session.user.id || member.guild?.id !== guild.id || !member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      throw new AssetError('asset_permissions')
    }
    return member
  }

  const access = async (req, res, next) => {
    noStore(req, res, async () => {
      if (!client.guilds.cache.has(req.params.guildId)) return res.status(404).json({ error: 'guild_not_found' })
      if (!client.cardAssets || client._shuttingDown) return res.status(503).json({ error: 'asset_storage' })
      try {
        req.cardActor = await actor(req)
        return next()
      } catch (err) {
        return respond(res, err)
      }
    })
  }

  const guarded = [requireAuth, requireFreshGuildPermissions, access]
  const fields = (val, allowed) => {
    if (!val || typeof val !== 'object' || Array.isArray(val) || Object.keys(val).length !== allowed.length || Object.keys(val).some(k => !allowed.includes(k))) {
      throw new AssetError('invalid_asset_request')
    }
  }

  const uploadGate = (req, res, next) => {
    if (req.get('content-type') !== 'application/octet-stream' || (req.get('content-encoding') && req.get('content-encoding') !== 'identity')) {
      return res.status(400).json({ error: 'invalid_asset_request' })
    }
    if (Number(req.get('content-length')) > MAX_IMAGE_BYTES) return res.status(413).json({ error: 'asset_too_large' })
    if (uploads >= 2) return res.status(503).json({ error: 'asset_busy' })
    uploads++
    let released = false
    const release = () => { if (!released) { released = true; uploads-- } }
    req.releaseCardUpload = release
    res.once('finish', release)
    const parser = express.raw({ type: 'application/octet-stream', limit: MAX_IMAGE_BYTES, inflate: false })
    const timer = setTimeout(() => { release(); res.status(408).json({ error: 'asset_request_cancelled' }); req.destroy() }, 10000)
    res.once('close', () => clearTimeout(timer))
    res.once('finish', () => clearTimeout(timer))
    parser(req, res, err => { clearTimeout(timer); if (err) { release(); if (!res.destroyed) respond(res, err) } else next() })
  }

  app.get('/cards/:guildId', ...guarded, (req, res) =>
    res.redirect(302, `/panel/?server=${encodeURIComponent(req.params.guildId)}&view=cards`)
  )
  app.get('/api/cards/:guildId', ...guarded, wrap(async (req, res) => res.json(await client.cardAssets.list(req.params.guildId))))
  app.get('/api/cards/:guildId/assets/:assetId', ...guarded, wrap(async (req, res) => {
    const buffer = await client.cardAssets.image(req.params.guildId, req.params.assetId)
    res.set('X-Content-Type-Options', 'nosniff').set('Content-Disposition', 'inline; filename="card-background.png"').type('png').send(buffer)
  }))
  app.post('/api/cards/:guildId/assets', ...guarded, uploadGate, wrap(async (req, res) => {
    fields(req.query, ['name', 'revision'])
    const result = await client.cardAssets.upload(req.params.guildId, req.session.user.id, req.query.name, req.body, req.query.revision, async () => {
      if (req.aborted || res.destroyed || client._shuttingDown) throw new AssetError('asset_request_cancelled')
      await actor(req)
    })
    res.status(201).json(result)
  }))
  app.put('/api/cards/:guildId/selection', ...guarded, wrap(async (req, res) => {
    fields(req.body, ['slot', 'assetId', 'revision'])
    res.json(await client.cardAssets.choose(req.params.guildId, req.body.slot, req.body.assetId, req.body.revision))
  }))
  app.delete('/api/cards/:guildId/assets/:assetId', ...guarded, wrap(async (req, res) => {
    fields(req.body, ['revision'])
    res.json(await client.cardAssets.remove(req.params.guildId, req.params.assetId, req.body.revision))
  }))
  app.post('/api/cards/:guildId/preview', ...guarded, wrap(async (req, res) => {
    fields(req.body, ['slot', 'assetId', 'name'])
    const { slot, assetId, name } = req.body
    if (!SLOTS.includes(slot) || typeof name !== 'string' || name.length > 120 || (typeof assetId !== 'string' && assetId !== null)) {
      throw new AssetError('invalid_asset_request')
    }
    if (assetId !== null && assetId !== 'legacy' && !(await client.cardAssets.list(req.params.guildId)).assets.some(a => a.id === assetId)) {
      throw new AssetError('asset_not_found')
    }
    const kind = slot.startsWith('welcome') ? 'welcome' : 'leave'
    const dm = slot.endsWith('Dm')
    const member = {
      guild: req.cardActor.guild,
      user: {
        username: name || 'Miembro de ejemplo',
        discriminator: '0',
        displayAvatarURL: opts => req.cardActor.user?.displayAvatarURL?.(opts) || null,
        toString: () => `@${name || 'Miembro de ejemplo'}`,
      },
    }
    const assets = {
      background: async () =>
        assetId === 'legacy'
          ? { managed: false }
          : { managed: true, buffer: assetId === null ? null : await client.cardAssets.image(req.params.guildId, assetId) },
    }
    const raw =
      kind === 'welcome'
        ? dm
          ? client.settings.get(req.params.guildId, 'welcome.dm_msg')
          : welcomeMessage(client.settings, req.params.guildId)
        : client.settings.get(req.params.guildId, `leave.${dm ? 'dm_msg' : 'msg'}`)
    const text = renderWelcomeMessage(raw || (kind === 'welcome' ? 'Bienvenido {user} a {guild}' : 'Hasta pronto {user}'), member.user, member.guild)
    let image = null
    let warning = null
    try {
      image = (await (kind === 'welcome' ? renderConfiguredWelcomeCard : renderConfiguredLeaveCard)(client.settings, member, { dm, assets })).toString('base64')
    } catch (err) {
      if (err instanceof AssetError) throw err
      warning = 'preview_unavailable'
    }
    await actor(req)
    if (client._shuttingDown || req.aborted) throw new AssetError('asset_request_cancelled')
    res.json({ image, text, warning, slot, preview: true })
  }))
}

module.exports = { registerCardsRoutes }
