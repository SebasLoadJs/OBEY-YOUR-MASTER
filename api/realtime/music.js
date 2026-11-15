const { canManageGuild } = require('../../bot/runtime/permissions')

// Verify the session and guild permissions without blocking every 500ms tick on
// remote MongoDB or Discord REST roundtrips.
function createSocketAuthorizer(fetchGuilds, { now = Date.now, ttl = 180000, hardTtl = 900000, sessionCheckMs = 30000 } = {}) {
  const permissions = new WeakMap()
  const sessionChecks = new WeakMap()
  const sharedGuildsByToken = new Map() // token -> { guilds, expiresAt, hardExpiresAt, refreshing }

  async function refreshSharedGuilds(token) {
    const cached = sharedGuildsByToken.get(token)
    if (cached?.refreshing) return cached.refreshing
    const pending = (async () => {
      const fetchedAt = now()
      const guilds = await fetchGuilds(token)
      if (!Array.isArray(guilds)) throw new Error('invalid_guilds')
      sharedGuildsByToken.set(token, {
        guilds,
        expiresAt: fetchedAt + ttl,
        hardExpiresAt: fetchedAt + hardTtl,
        refreshing: null,
      })
      if (sharedGuildsByToken.size > 256) {
        const oldest = sharedGuildsByToken.keys().next().value
        if (oldest && oldest !== token) sharedGuildsByToken.delete(oldest)
      }
      return guilds
    })().catch(error => {
      const cur = sharedGuildsByToken.get(token)
      if (cur && cur.refreshing === pending) cur.refreshing = null
      throw error
    })
    if (cached) cached.refreshing = pending
    else sharedGuildsByToken.set(token, { guilds: null, expiresAt: 0, hardExpiresAt: 0, refreshing: pending })
    return pending
  }

  return async (socket, guildId, { background = false } = {}) => {
    const req = socket.request
    const lastCheck = sessionChecks.get(socket) || 0
    if (!req.session?.user || now() - lastCheck >= sessionCheckMs) {
      try {
        await new Promise((resolve, reject) => req.session.reload(error => error ? reject(error) : resolve()))
        sessionChecks.set(socket, now())
      } catch {
        sessionChecks.delete(socket)
        permissions.delete(socket)
        throw new Error('not_authenticated')
      }
    }
    const user = req.session?.user
    if (!user?.id || !Number.isFinite(user.expires_at) || user.expires_at <= now()) {
      sessionChecks.delete(socket)
      permissions.delete(socket)
      throw new Error('not_authenticated')
    }
    if (guildId === undefined) return

    let snapshot = permissions.get(socket)
    if (!snapshot && Array.isArray(user.guilds) && user.access_token) {
      const sessionFetchedAt = Number(user.guilds_fetched_at) || now()
      snapshot = {
        userId: user.id,
        token: user.access_token,
        guilds: user.guilds,
        expiresAt: sessionFetchedAt + ttl,
        hardExpiresAt: sessionFetchedAt + 300000,
      }
      permissions.set(socket, snapshot)
    }

    const tokenEntry = user.access_token ? sharedGuildsByToken.get(user.access_token) : null
    if (tokenEntry?.guilds && (!snapshot || snapshot.token !== user.access_token || tokenEntry.expiresAt > snapshot.expiresAt)) {
      snapshot = {
        userId: user.id,
        token: user.access_token,
        guilds: tokenEntry.guilds,
        expiresAt: tokenEntry.expiresAt,
        hardExpiresAt: tokenEntry.hardExpiresAt,
      }
      permissions.set(socket, snapshot)
    }

    if (!snapshot || snapshot.userId !== user.id || snapshot.token !== user.access_token || now() >= snapshot.expiresAt) {
      if (background && snapshot && snapshot.userId === user.id && snapshot.token === user.access_token && now() < snapshot.hardExpiresAt) {
        void refreshSharedGuilds(user.access_token).then(guilds => {
          const fresh = sharedGuildsByToken.get(user.access_token)
          permissions.set(socket, {
            userId: user.id,
            token: user.access_token,
            guilds,
            expiresAt: fresh?.expiresAt || now() + ttl,
            hardExpiresAt: fresh?.hardExpiresAt || now() + 300000,
          })
        }).catch(() => {})
      } else {
        try {
          const guilds = await refreshSharedGuilds(user.access_token)
          const fresh = sharedGuildsByToken.get(user.access_token)
          snapshot = {
            userId: user.id,
            token: user.access_token,
            guilds,
            expiresAt: fresh?.expiresAt || now() + ttl,
            hardExpiresAt: fresh?.hardExpiresAt || now() + 300000,
          }
          permissions.set(socket, snapshot)
        } catch (error) {
          if (snapshot && snapshot.userId === user.id && snapshot.token === user.access_token && now() < snapshot.hardExpiresAt) {
            snapshot.expiresAt = now() + 15000
          } else {
            permissions.delete(socket)
            throw new Error(error.message === 'not_authenticated' ? 'not_authenticated' : 'permissions_unavailable')
          }
        }
      }
    }
    if (!canManageGuild({ guilds: snapshot.guilds }, guildId)) throw new Error('no_permission')
  }
}

function createMusicRealtime(io, client, authorize, { onAction, revalidateMs = 15000 } = {}) {
  const connections = new Map()
  const room = guildId => `guild:${guildId}:music`
  function remove(socket, data, guildId) {
    data.subscriptions.delete(guildId)
    for (const [key, entry] of data.pending) if (entry.guildId === guildId) data.pending.delete(key)
    socket.leave(room(guildId))
  }
  function enqueue(socket, data, guildId, event, payload, { forceAuth = false } = {}) {
    const sub = data.subscriptions.get(guildId)
    if (!sub || !socket.connected) return Promise.resolve()

    const user = socket.request?.session?.user
    if (sub.joined && !forceAuth && user?.id && Number.isFinite(user.expires_at) && user.expires_at > Date.now() && Date.now() - sub.verifiedAt < revalidateMs) {
      if (!client.guilds.cache.has(guildId)) {
        remove(socket, data, guildId)
        socket.emit('player:error', { error: 'no_permission' })
        return Promise.resolve()
      }
      const nextPayload = typeof payload === 'function' ? payload() : payload
      if (nextPayload != null) socket.emit(event, nextPayload)
      return Promise.resolve()
    }

    const key = `${guildId}:${event}`
    const existing = data.pending.get(key)
    if (existing) existing.payload = payload
    else data.pending.set(key, { guildId, event, payload, token: sub.token })
    if (data.running) return data.running
    data.running = (async () => {
      while (data.pending.size && socket.connected) {
        const [key, entry] = data.pending.entries().next().value
        const activeSub = data.subscriptions.get(entry.guildId)
        try {
          await authorize(socket, entry.guildId, { background: Boolean(activeSub?.joined) })
          if (!socket.connected || data.subscriptions.get(entry.guildId)?.token !== entry.token) continue
          if (!client.guilds.cache.has(entry.guildId)) throw new Error('no_permission')
          if (!activeSub.joined) {
            await socket.join(room(entry.guildId))
            if (!socket.connected || data.subscriptions.get(entry.guildId)?.token !== entry.token) {
              socket.leave(room(entry.guildId)); continue
            }
            activeSub.joined = true
          }
          activeSub.verifiedAt = Date.now()
          const nextPayload = entry.payload()
          if (nextPayload != null) socket.emit(entry.event, nextPayload)
        } catch (error) {
          remove(socket, data, entry.guildId)
          const code = ['not_authenticated', 'no_permission', 'permissions_unavailable'].includes(error.message)
            ? error.message : 'permissions_unavailable'
          socket.emit('player:error', { error: code })
          if (code === 'not_authenticated') socket.disconnect(true)
        } finally {
          if (data.pending.get(key) === entry) data.pending.delete(key)
        }
      }
    })().finally(() => { data.running = null })
    return data.running
  }
  io.on('connection', socket => {
    const data = { subscriptions: new Map(), pending: new Map(), running: null }
    connections.set(socket, data)
    socket.on('join', guildId => {
      if (typeof guildId !== 'string' || !client.guilds.cache.has(guildId) || data.subscriptions.size >= 20) {
        socket.emit('player:error', { error: 'no_permission' }); return
      }
      remove(socket, data, guildId)
      data.subscriptions.set(guildId, { token: Symbol(guildId), joined: false, verifiedAt: 0 })
      enqueue(socket, data, guildId, 'player:state', () => client.music?.getPublicState?.(guildId) || { guildId, active: false }, { forceAuth: true })
    })
    socket.on('leave', guildId => { if (typeof guildId === 'string') remove(socket, data, guildId) })
    if (typeof onAction === 'function') {
      socket.on('player:action', async (request, ack) => {
        const respond = typeof ack === 'function' ? ack : () => {}
        const guildId = typeof request?.guildId === 'string' ? request.guildId : ''
        const action = typeof request?.action === 'string' ? request.action : ''
        if (!guildId || !action || !client.guilds.cache.has(guildId)) {
          return respond({ ok: false, error: 'guild_not_found' })
        }
        try {
          await authorize(socket, guildId)
          const result = await onAction(guildId, action, request?.value)
          respond(result)
        } catch (error) {
          const code = ['not_authenticated', 'no_permission', 'permissions_unavailable'].includes(error?.message)
            ? error.message : 'control_failed'
          respond({ ok: false, error: code })
        }
      })
    }
    socket.on('disconnect', () => { data.subscriptions.clear(); data.pending.clear(); connections.delete(socket) })
  })
  return {
    publish(guildId, event, payload) {
      return Promise.all([...connections].map(([socket, data]) => enqueue(socket, data, guildId, event, payload)))
    },
    disconnectSession(sessionId) {
      for (const socket of connections.keys()) if (socket.request.sessionID === sessionId) socket.disconnect(true)
    },
  }
}

module.exports = { createMusicRealtime, createSocketAuthorizer }
