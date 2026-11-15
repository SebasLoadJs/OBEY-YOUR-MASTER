const { reloadSession, saveSession, invalidateSession } = require('./auth')
const { stamp } = require('./sessions')
const fail = code => { throw Object.assign(new Error(code), { code }) }

const DEFAULT_GUILD_TTL_MS = 180000
const STALE_FALLBACK_MAX_AGE_MS = 900000
const inFlightFetchByToken = new Map()
const inFlightBySession = new Map()

function sanitizeGuilds(guilds) {
  if (!Array.isArray(guilds) || guilds.length > 2000) fail('permissions_unavailable')
  const seen = new Set()
  return guilds.map(guild => {
    const rawPermissions = guild?.permissions_new ?? guild?.permissions ?? '0'
    let permissions = null
    if (typeof rawPermissions === 'string' && /^\d{1,24}$/.test(rawPermissions)) {
      permissions = rawPermissions
    } else if (typeof rawPermissions === 'number' && Number.isSafeInteger(rawPermissions) && rawPermissions >= 0) {
      permissions = String(rawPermissions)
    }
    if (typeof guild?.id !== 'string' || !/^\d{17,20}$/.test(guild.id) || seen.has(guild.id) ||
      !permissions ||
      guild.owner !== undefined && typeof guild.owner !== 'boolean') fail('permissions_unavailable')
    seen.add(guild.id)
    return { id: guild.id, name: String(guild.name || 'Servidor').slice(0, 100), owner: guild.owner === true, permissions,
      icon: typeof guild.icon === 'string' && /^(?:a_)?[a-f0-9]{32}$/.test(guild.icon) ? guild.icon : null }
  })
}

async function coalesceTokenFetch(token, fetchGuilds) {
  const existing = inFlightFetchByToken.get(token)
  if (existing) return existing
  const pending = (async () => sanitizeGuilds(await fetchGuilds(token)))()
  inFlightFetchByToken.set(token, pending)
  try { return await pending }
  finally {
    if (inFlightFetchByToken.get(token) === pending) inFlightFetchByToken.delete(token)
  }
}

async function performFreshRead(req, fetchGuilds, { maxAgeMs = DEFAULT_GUILD_TTL_MS } = {}) {
  const before = { authVersion: req.session?.authVersion, user: { ...req.session?.user } }
  const fetchedAt = Number(before.user?.guilds_fetched_at)
  const ageMs = Number.isFinite(fetchedAt) ? Math.max(0, Date.now() - fetchedAt) : Infinity
  const hasCachedGuilds = Array.isArray(before.user?.guilds) && before.user.expires_at > Date.now()

  if (maxAgeMs > 0 && hasCachedGuilds && ageMs < maxAgeMs) {
    // Stale-while-revalidate when approaching TTL so Discord REST latency never stalls user clicks.
    if (ageMs >= Math.floor(maxAgeMs * 0.75) && before.user?.access_token && !inFlightFetchByToken.has(before.user.access_token)) {
      void performFreshRead(req, fetchGuilds, { maxAgeMs: 0 }).catch(() => {})
    }
    return req.session.user
  }

  let guilds
  try {
    guilds = await coalesceTokenFetch(before.user.access_token, fetchGuilds)
  } catch (error) {
    await reloadSession(req)
    if (stamp(req.session) !== stamp(before)) fail('not_authenticated')
    if (error?.response?.status === 401) { await invalidateSession(req); fail('not_authenticated') }
    if (maxAgeMs > 0 && hasCachedGuilds && ageMs < STALE_FALLBACK_MAX_AGE_MS && req.session.user.expires_at > Date.now()) {
      return req.session.user
    }
    fail('permissions_unavailable')
  }

  await reloadSession(req)
  if (stamp(req.session) !== stamp(before) || req.session.user.expires_at <= Date.now()) fail('not_authenticated')
  req.session.user = { ...req.session.user, guilds, guilds_fetched_at: Date.now() }
  try {
    await saveSession(req, before)
  } catch (error) {
    if (error?.code === 'session_changed') {
      await reloadSession(req)
      if (stamp(req.session) !== stamp(before) || req.session.user.expires_at <= Date.now()) fail('not_authenticated')
      if (Array.isArray(req.session.user?.guilds)) return req.session.user
    }
    throw error
  }
  return req.session.user
}

async function readFreshGuilds(req, fetchGuilds, options = {}) {
  const sid = req.sessionID
  if (!sid) return performFreshRead(req, fetchGuilds, options)
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_GUILD_TTL_MS
  if (maxAgeMs > 0 && Array.isArray(req.session?.user?.guilds) && Number.isFinite(req.session.user.guilds_fetched_at) &&
      req.session.user.expires_at > Date.now() && Date.now() - req.session.user.guilds_fetched_at < maxAgeMs) {
    return req.session.user
  }
  const active = inFlightBySession.get(sid)
  if (active && maxAgeMs > 0) {
    const user = await active
    if (req.session?.user && user && req.session.user.id === user.id) {
      req.session.user = { ...req.session.user, guilds: user.guilds, guilds_fetched_at: user.guilds_fetched_at }
    }
    return user
  }
  const operation = performFreshRead(req, fetchGuilds, options)
  inFlightBySession.set(sid, operation)
  try { return await operation }
  finally {
    if (inFlightBySession.get(sid) === operation) inFlightBySession.delete(sid)
  }
}

function freshGuildPermissions(fetchGuilds, options = {}) {
  return async (req, res, next) => {
    try { await readFreshGuilds(req, fetchGuilds, options); return next() }
    catch (error) {
      const unauthenticated = error?.code === 'not_authenticated'
      res.status(unauthenticated ? 401 : 503)
      if (req.path?.startsWith('/api/')) return res.json({ error: unauthenticated ? 'not_authenticated' : 'permissions_unavailable' })
      return res.send(unauthenticated ? 'Tu sesión ya no está disponible. <a href="/login">Iniciar sesión</a>.'
        : 'No se pudieron verificar tus permisos en Discord. <a href="/dashboard">Volver a intentarlo</a>.')
    }
  }
}

module.exports = { freshGuildPermissions, readFreshGuilds, sanitizeGuilds }
