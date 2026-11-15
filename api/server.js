const express    = require('express')
const session    = require('express-session')
const MongoStore = require('connect-mongo')
const path       = require('path')
const axios      = require('axios')
const http       = require('http')
const crypto     = require('crypto')
const { Server } = require('socket.io')
const { PermissionFlagsBits } = require('discord.js')
const { freshGuildPermissions, readFreshGuilds } = require('./permissions')
const { fenceSessionStore } = require('./sessions')
const { createDiscordOAuth } = require('./oauth')
const { publicStats, streamStatistics } = require('./statistics')
const { createMusicRealtime, createSocketAuthorizer } = require('./realtime/music')
const { canManageGuild } = require('../bot/runtime/permissions')
const { sessionAuth, establishSession, dashboardReturnTo, consumeOAuthState, saveSession, invalidateSession, publicUser, createSessionId, trackSessionIssuance } = require('./auth')
const { createLanguageSettings } = require('../services/config/language')
const { availableLanguages } = require('../bot/setup/language')
const { createPrefixSettings } = require('../services/config/prefix')
const { readDjRoles } = require('../services/config/dj')
const { saveDjRoleForm } = require('./forms')
const { readMusicDefaults, equalizerProfiles } = require('../services/config/music')
const { saveMusicDefaultForm } = require('./forms')
const { isNodeReady } = require('../services/music/nodes')

module.exports = async client => {
  const app    = express()
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    const register = app[method].bind(app)
    app[method] = (route, ...handlers) => {
      if (!handlers.length) return register(route)
      return register(route, ...handlers.map(handler => handler.constructor.name === 'AsyncFunction' ? (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next) : handler))
    }
  }
  const config = client.config

  const DISCORD_CLIENT_ID     = process.env.DISCORD_CLIENT_ID     || config.clientid
  const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET
  const SESSION_SECRET        = process.env.SESSION_SECRET
  const BASE_URL              = process.env.DASHBOARD_BASE_URL    || 'http://localhost:3000'
  const PORT                  = parseInt(process.env.DASHBOARD_PORT || '3002', 10)
  const MONGO_URL             = process.env.MONGO_URL || process.env.mongourl || config.mongourl
  const REDIRECT_URI          = `${BASE_URL}/auth/callback`

  if (!DISCORD_CLIENT_SECRET) {
    console.warn('[Dashboard] DISCORD_CLIENT_SECRET no configurado, dashboard desactivado.'.yellow)
    return
  }
  if (!SESSION_SECRET) {
    console.warn('[Dashboard] SESSION_SECRET no configurado, dashboard desactivado.'.yellow)
    return
  }

  app.use('/api/architect', express.json({ limit: '1mb' }))
  app.use('/api/config', express.json({ limit: '16kb' }))
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('X-Frame-Options', 'DENY')
    res.set('Content-Security-Policy', "frame-ancestors 'none'")
    res.set('Referrer-Policy', 'same-origin')
    next()
  })
  app.set('trust proxy', 1)
  const secureCookies = /^https:\/\//i.test(BASE_URL)
  const sessionMiddleware = session({
    secret: SESSION_SECRET,
    genid: createSessionId,
    resave: false,
    saveUninitialized: false,
    proxy: secureCookies,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: 'lax',
      secure: secureCookies,
    },
    store: fenceSessionStore(MongoStore.create({ mongoUrl: MONGO_URL, collectionName: 'dashboard_sessions' })),
  })
  const isPublicStateless = req => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false
    const p = req.path || ''
    return p === '/health' || p.startsWith('/api/public/')
  }
  app.use((req, res, next) => {
    if (isPublicStateless(req)) return next()
    return sessionMiddleware(req, res, error => {
      if (!error) return next()
      if (res.headersSent) return next(error)
      res.set('Cache-Control', 'private, no-store').vary('Cookie')
      return req.path.startsWith('/api/') ? res.status(503).json({ error: 'session_unavailable' })
        : res.status(503).send('No se pudo verificar la sesión. Inténtalo de nuevo.')
    })
  })
  app.use((req, res, next) => (isPublicStateless(req) ? next() : trackSessionIssuance(req, res, next)))
  app.use((req, res, next) => (isPublicStateless(req) ? next() : require('./security').csrfProtection(BASE_URL)(req, res, next)))

  // ─── OAuth2 helpers ───────────────────────────────────────────────────────

  const oauth = createDiscordOAuth(axios, { clientId: DISCORD_CLIENT_ID, clientSecret: DISCORD_CLIENT_SECRET, redirectUri: REDIRECT_URI })
  const requireAuth = sessionAuth(oauth.refresh)
  const fetchDiscordGuilds = oauth.fetchGuilds
  const requireFreshGuildPermissions = freshGuildPermissions(fetchDiscordGuilds)
  require('./routes/frontend')(app, client, { requireAuth, fetchGuilds: fetchDiscordGuilds })
  require('./index').registerApi(app, client, { canManageGuild, requireAuth, requireFreshGuildPermissions })

  require('../services/music/apiRoutes')(app, client, { canManageGuild, requireAuth, requireFreshGuildPermissions })
  require('./routes/nowplaying')(app, client, { canManageGuild, requireAuth, requireFreshGuildPermissions })

  // ─── Public routes ────────────────────────────────────────────────────────

  app.get('/health', (req, res) => {
    const database = client._dbReady && require('mongoose').connection.readyState === 1
    const node = client.music?.getNode?.()
    const music = isNodeReady(node)
    const healthy = database && music && !client._shuttingDown
    res.set('Cache-Control', 'no-store').status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', database: Boolean(database), music, uptime: Math.floor(process.uptime()) })
  })

  // Frontend pages and static assets are served by the standalone Next.js server (BASE_URL).

  app.get('/login', async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    const before = { ...req.session }
    req.session.oauthReturnTo = dashboardReturnTo(req.query.returnTo)
    const state = crypto.randomBytes(24).toString('hex')
    req.session.oauthState = state
    delete req.session.oauthPending
    const params = new URLSearchParams({ client_id: DISCORD_CLIENT_ID, redirect_uri: REDIRECT_URI,
      response_type: 'code', scope: 'identify guilds', state })
    try {
      await saveSession(req, before, 'state')
      return res.redirect(`https://discord.com/oauth2/authorize?${params}`)
    } catch { return res.redirect('/?error=session_failed') }
  })

  app.get('/auth/callback', async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    const { code, state, error } = req.query
    let consumed
    try { consumed = await consumeOAuthState(req, state) }
    catch { return res.redirect('/?error=invalid_state') }
    if (error) return res.redirect('/?error=access_denied')
    if (typeof code !== 'string' || !code || code.length > 2048) return res.redirect('/?error=no_code')
    let phase = 'exchange'
    try {
      const user = await oauth.exchange(code)
      const previousId = req.sessionID
      phase = 'session'
      await establishSession(req, user, { pendingId: consumed.pendingId })
      realtime.disconnectSession(previousId)
      return res.redirect(consumed.returnTo)
    } catch (error) {
      const providerCode = String(error?.response?.data?.error || '')
      const safeProviderCode = ['invalid_grant', 'invalid_client', 'invalid_scope', 'server_error', 'temporarily_unavailable'].includes(providerCode) ? providerCode : null
      const sessionCode = String(error?.code || '')
      const safeSessionCode = ['session_revoked', 'session_changed', 'session_unavailable', 'not_authenticated', 'invalid_oauth_response', 'permissions_unavailable', 'ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND'].includes(sessionCode) ? sessionCode : null
      console.warn('[Dashboard OAuth] callback_failed', JSON.stringify({ phase: error?.oauthPhase || phase,
        status: Number.isSafeInteger(error?.response?.status) ? error.response.status : null,
        providerCode: safeProviderCode, sessionCode: safeSessionCode }))
      return res.redirect('/?error=auth_failed')
    }
  })

  app.post('/logout', async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    const token = req.session?.user?.access_token, sid = req.sessionID
    try { await invalidateSession(req) }
    catch { return res.status(503).send('No se pudo confirmar el cierre de sesión. Inténtalo de nuevo.') }
    realtime.disconnectSession(sid)
    res.clearCookie('connect.sid', { path: '/', httpOnly: true, sameSite: 'lax', secure: secureCookies })
    if (token) oauth.revoke(token).catch(() => {})
    return res.redirect('/')
  })

  // ─── Refresh guilds (AJAX) ────────────────────────────────────────────────

  app.post('/api/refresh-guilds', requireAuth, async (req, res) => {
    try {
      const user = await readFreshGuilds(req, fetchDiscordGuilds, { maxAgeMs: 0 })
      return res.json({ ok: true, count: user.guilds.length })
    } catch (error) { return res.status(error.code === 'not_authenticated' ? 401 : 503).json({ ok: false, error: error.code === 'not_authenticated' ? 'not_authenticated' : 'permissions_unavailable' }) }
  })

  // ─── SSE — stats en tiempo real ───────────────────────────────────────────

  const sseCache = { data: null, lastUpdated: 0 }
  function computeStats() {
    const now = Date.now()
    if (sseCache.data && now - sseCache.lastUpdated < 1000) return sseCache.data
    const mem = process.memoryUsage()
    sseCache.data = {
      guilds:        client.guilds.cache.size,
      users:         client.guilds.cache.reduce((a, g) => a + (g.memberCount || 0), 0),
      activePlayers: client.nyxlink?.players?.size ?? 0,
      uptime:        Math.floor(process.uptime()),
      memUsed:       Math.round(mem.heapUsed  / 1024 / 1024),
      memTotal:      Math.round(mem.heapTotal  / 1024 / 1024),
      rss:           Math.round(mem.rss        / 1024 / 1024),
      ping:          Math.round(client.ws.ping),
      updatedAt:     now,
    }
    sseCache.lastUpdated = now
    return sseCache.data
  }

  app.get('/api/sse', requireAuth, async (req, res) => streamStatistics(req, res, computeStats))

  // Anonymous landing pages receive only aggregate counters. Internal metrics
  // keep the existing authenticated panel access and are never shared-cacheable.
  app.get('/api/stats', async (req, res) => {
    res.set('Cache-Control', 'private, no-store').vary('Cookie')
    if (!req.session?.user) return res.json(publicStats(computeStats()))
    return requireAuth(req, res, () => res.json(computeStats()))
  })

  // ─── Invite leaderboard ───────────────────────────────────────────────────

  app.get('/api/invites/:guildId', requireAuth, (req, res) => {
    const { guildId } = req.params
    if (!canManageGuild(req.session.user, guildId))
      return res.status(403).json({ ok: false, error: 'no_permission' })
    const guild = client.guilds.cache.get(guildId)
    if (!guild) return res.json({ ok: false, leaderboard: [] })

    const all = client.invitesdb?.array() || []
    const entries = all
      .filter(e => e.guildId === guildId && !e.bot)
      .map(e => {
        const member = guild.members.cache.get(e.id)
        return {
          id:       e.id,
          username: member?.user?.username || `Unknown (${e.id})`,
          avatar:   member?.user?.displayAvatarURL({ extension: 'png', size: 64, forceStatic: true }) || null,
          invites:  Math.max(0, (e.invites || 0) - (e.fake || 0) - (e.leaves || 0)),
          total:    e.invites  || 0,
          fake:     e.fake     || 0,
          leaves:   e.leaves   || 0,
        }
      })
      .sort((a, b) => b.invites - a.invites)
      .slice(0, 20)

    res.json({ ok: true, leaderboard: entries })
  })

  // ─── Dashboard — server list ──────────────────────────────────────────────

  app.get('/dashboard', requireAuth, (_req, res) => res.redirect(302, '/panel/'))

  // ─── Guild settings GET / JSON overview ───────────────────────────────────

  app.get('/dashboard/:guildId', requireAuth, (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.redirect('/panel/')
    if (!canManageGuild(req.session.user, req.params.guildId)) return res.redirect('/panel/?error=no_permission')
    return res.redirect(302, `/panel/?server=${encodeURIComponent(guild.id)}&view=configuration`)
  })

  app.get('/api/guild/:guildId/overview', requireAuth, async (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, req.params.guildId)) return res.status(403).json({ error: 'no_permission' })

    const actorId = req.session.user.id
    const [welcomeRes, logsRes, langRes, prefixRes, djRes, musicRes] = await Promise.allSettled([
      client.welcomeConfiguration.readPublished({ guildId: guild.id, actorId }),
      require('../services/logs/configuration').createLogConfiguration(client,
        { guildId: guild.id, actorId }, require('../bot/setup/logs').logSetupDefinition().fields).read(),
      createLanguageSettings(client.settings, () => Boolean(client._shuttingDown)).read(guild.id),
      createPrefixSettings(client).read(guild.id),
      readDjRoles(client, { guildId: guild.id, actorId, transport: 'web' }),
      readMusicDefaults(client, { guildId: guild.id, actorId, transport: 'web' }),
    ])
    if (welcomeRes.status === 'rejected') {
      if (welcomeRes.reason?.code === 'configuration_permissions') return res.status(403).json({ error: 'no_permission' })
      throw welcomeRes.reason
    }
    if (logsRes.status === 'rejected') {
      const denied = logsRes.reason?.code === 'setup_denied'
      return res.status(denied ? 403 : 503).json({ error: denied ? 'setup_denied' : 'setup_storage' })
    }
    if (langRes.status === 'rejected') return res.status(503).json({ error: 'language_storage' })
    if (prefixRes.status === 'rejected') return res.status(503).json({ error: 'setup_storage' })
    if (djRes.status === 'rejected') {
      const denied = djRes.reason?.code === 'setup_denied'
      return res.status(denied ? 403 : 503).json({ error: denied ? 'setup_denied' : 'setup_storage' })
    }
    if (musicRes.status === 'rejected') {
      const denied = musicRes.reason?.code === 'setup_denied'
      return res.status(denied ? 403 : 503).json({ error: denied ? 'setup_denied' : 'setup_storage' })
    }
    const welcome = welcomeRes.value
    const logsConfiguration = logsRes.value
    const language = langRes.value
    const prefix = prefixRes.value
    const djRoles = djRes.value
    const musicDefaults = musicRes.value
    const settings = { ...(client.settings.get(guild.id) || {}), defaultVolume: musicDefaults.values.volume, autoplay: musicDefaults.values.autoplay, defaultEqualizer: musicDefaults.values.equalizer,
      musicDefaultsRevision: musicDefaults.revision, prefix: prefix.values.prefix || client.config?.prefix || '!', prefixRevision: prefix.revision,
      djroles: djRoles.values.roles, djRolesRevision: djRoles.revision,
      language: language.language, languageRevision: language.revision,
      musicChannel: client.musicsettings?.get?.(guild.id, 'channel') || null,
      welcomeMessage: welcome.message, welcomeChannel:welcome.channelId, welcomeRevision:welcome.revision }
    const allCh    = [...guild.channels.cache.values()]
    const logActor = guild.members.cache.get(req.session.user.id)
    const visibleLogChannels = allCh.filter(channel => channel.permissionsFor(logActor)?.has(PermissionFlagsBits.ViewChannel))

    return res.json({
      guild: { id: guild.id, name: guild.name, icon: guild.iconURL(), memberCount: guild.memberCount },
      settings,
      languages: availableLanguages(client),
      equalizerProfiles,
      djRoleOptions: [...guild.roles.cache.values()].map(role => ({ id: role.id, name: role.name }))
        .concat(djRoles.values.roles.filter(id => !guild.roles.cache.has(id)).map(id => ({ id, name: `Rol no disponible (${id})` }))),
      logsConfiguration,
      logDestinationChannels: visibleLogChannels.filter(channel => [0, 5].includes(channel.type)).map(channel => ({ id: channel.id, name: channel.name })),
      logSourceChannels: visibleLogChannels.filter(channel => [0, 2, 4, 5, 13, 15, 16].includes(channel.type)).map(channel => ({ id: channel.id, name: channel.name })),
      channels: allCh.filter(c => c.type === 0).map(c => ({ id: c.id, name: c.name })).sort((a,b)=>a.name.localeCompare(b.name)),
      categories: allCh.filter(c => c.type === 4).map(c => ({ id: c.id, name: c.name })).sort((a,b)=>a.name.localeCompare(b.name)),
      roles: guild.roles.cache.filter(r => !r.managed && r.id !== guild.id)
        .map(r => ({ id: r.id, name: r.name, color: r.hexColor }))
        .sort((a,b) => b.position - a.position),
    })
  })

  // ─── Guild settings POST ──────────────────────────────────────────────────

  app.post('/dashboard/:guildId', requireAuth, requireFreshGuildPermissions, async (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'Guild not found' })

    if (!canManageGuild(req.session.user, req.params.guildId))
      return res.status(403).json({ error: 'No permission' })

    const b     = req.body
    const wantsJson = Boolean(req.is('application/json') || req.get('accept')?.includes('application/json'))
    const isEnabledFlag = v => v === 'on' || v === true
    if (b._intent === 'musicDefaults') return saveMusicDefaultForm(client, req, res, guild)
    if (['defaultVolume', 'autoplay', 'defaultEqualizer', 'defaulteq', 'musicDefaultsRevision', 'defaultvolume', 'defaultap'].some(key => Object.hasOwn(b, key)))
      return res.status(409).json({ error: 'music_defaults_moved', message: 'Abre Música y usa Guardar ajustes de inicio.' })
    if (b._intent === 'djRoles') return saveDjRoleForm(client, req, res, guild)
    if (['djRole', 'djroles', 'djRoles', 'djRolesRevision'].some(key => Object.hasOwn(b, key)))
      return res.status(409).json({ error: 'dj_configuration_moved', message: 'Abre la sección Roles DJ y usa su botón Guardar roles DJ.' })
    if (b._intent === 'prefix') {
      if (Object.keys(b).some(key => !['_intent', 'prefix', 'prefixRevision', '_csrf'].includes(key)))
        return res.status(400).json({ error: 'invalid_setup' })
      try {
        const saved = await createPrefixSettings(client).save(guild.id, { prefix: b.prefix }, b.prefixRevision)
        if (wantsJson) return res.json({ ok: true, prefix: saved.values.prefix, prefixRevision: saved.revision })
        return res.redirect(303, `/panel/?server=${guild.id}&view=configuration&prefixSaved=1`)
      } catch (error) {
        const codes = { invalid_setup: 400, setup_conflict: 409, setup_unavailable: 503, setup_storage: 503 }
        const code = Object.hasOwn(codes, error?.code) ? error.code : 'setup_storage'
        return res.status(codes[code]).json({ error: code })
      }
    }
    if (Object.hasOwn(b, 'prefix') || Object.hasOwn(b, 'prefixRevision'))
      return res.status(409).json({ error: 'prefix_configuration_moved', configurationUrl: `/panel/?server=${guild.id}&view=configuration` })
    if (b._intent === 'language') {
      if (Object.keys(b).some(key => !['_intent', 'language', 'languageRevision', '_csrf'].includes(key)) ||
          !availableLanguages(client).some(item => item.code === b.language))
        return res.status(400).json({ error: 'language_invalid' })
      try {
        const saved = await createLanguageSettings(client.settings, () => Boolean(client._shuttingDown))
          .save(guild.id, b.language, b.languageRevision)
        if (wantsJson) return res.json({ ok: true, language: saved.language, languageRevision: saved.revision })
        return res.redirect(303, `/panel/?server=${guild.id}&view=configuration&languageSaved=1`)
      } catch (error) {
        const codes = { language_invalid: 400, language_conflict: 409, language_unavailable: 503, language_storage: 503 }
        const code = Object.hasOwn(codes, error?.code) ? error.code : 'language_storage'
        return res.status(codes[code]).json({ error: code })
      }
    }
    if (Object.hasOwn(b, 'language') || Object.hasOwn(b, 'languageRevision'))
      return res.status(409).json({ error: 'language_configuration_moved', configurationUrl: `/panel/?server=${guild.id}&view=configuration` })
    if (['modLogChannel', 'log_messages', 'log_members', 'log_moderation', 'log_voice', 'log_server'].some(key => Object.hasOwn(b, key)))
      return res.status(409).json({ error: 'logs_configuration_moved', configurationUrl: `/panel/?server=${guild.id}&view=configuration` })
    const patch = {}

    // General
    if (b.memberCount !== undefined) patch.memberCount = b.memberCount || null
    patch.autoEmbed = isEnabledFlag(b.autoEmbed)
    patch.autoMeme  = isEnabledFlag(b.autoMeme)

    // Moderation
    if (b.muteRole      !== undefined) patch.muteRole      = b.muteRole      || null
    patch.antiSpam  = isEnabledFlag(b.antiSpam)
    patch.antiLinks = isEnabledFlag(b.antiLinks)
    patch.antiCaps  = isEnabledFlag(b.antiCaps)

    // Anti-discord (invite links filter)
    patch.antiDiscord         = isEnabledFlag(b.antiDiscord)
    if (b.antiDiscordMute !== undefined)
      patch.antiDiscordMute   = Math.max(1, Math.min(10, parseInt(b.antiDiscordMute) || 2))

    // Anti-mention
    patch.antiMention         = isEnabledFlag(b.antiMention)
    if (b.antiMentionLimit !== undefined)
      patch.antiMentionLimit  = Math.max(2, Math.min(20, parseInt(b.antiMentionLimit) || 5))

    // Anti-selfbot
    patch.antiSelfbot = isEnabledFlag(b.antiSelfbot)

    // Welcome / leave
    const welcomePatch={}
    if(b.welcomeChannel!==undefined)welcomePatch.channelId=b.welcomeChannel||null
    if(b.welcomeMessage!==undefined)welcomePatch.message=b.welcomeMessage
    if(Object.keys(welcomePatch).length){
      try{
        if(typeof b.welcomeRevision!=='string')return res.status(400).json({error:'invalid_configuration'})
        await client.welcomeConfiguration.savePublished({guildId:guild.id,actorId:req.session.user.id},{patch:welcomePatch,expectedRevision:b.welcomeRevision})
      }catch(error){return res.status(error.code==='configuration_conflict'?409:error.code==='configuration_permissions'?403:error.code==='invalid_configuration'?400:503).json({error:error.code||'configuration_storage'})}
    }
    if (b.leaveChannel   !== undefined) patch.leaveChannel   = b.leaveChannel   || null
    if (b.leaveMessage   !== undefined) patch.leaveMessage   = String(b.leaveMessage   || '').slice(0, 500)

    // Music
    if (b.musicChannel  !== undefined) patch.musicChannel  = b.musicChannel  || null

    // DJ role + birthday
    if (b.birthdayChannel !== undefined) patch.birthdayChannel = b.birthdayChannel || null

    // Build bot-format paths
    const botPatch = {}
    if (patch.leaveChannel   !== undefined) botPatch['leave.channel']   = patch.leaveChannel   || 'nochannel'
    if (patch.leaveMessage   !== undefined) botPatch['leave.msg']       = patch.leaveMessage
    if (patch.muteRole       !== undefined) botPatch['mute.roleId']     = patch.muteRole       || null
    if (patch.antiSpam  !== undefined) { botPatch['autowarn.antispam']  = patch.antiSpam;  botPatch['antispam.enabled']  = patch.antiSpam  ? 1 : 0 }
    if (patch.antiLinks !== undefined) { botPatch['autowarn.antilinks'] = patch.antiLinks; botPatch['antilink.enabled']  = patch.antiLinks ? 1 : 0 }
    if (patch.antiCaps  !== undefined) { botPatch['autowarn.anticaps']  = patch.antiCaps;  botPatch['anticaps.enabled']  = patch.antiCaps  ? 1 : 0 }
    if (patch.antiDiscord  !== undefined) { botPatch['antidiscord.enabled']  = patch.antiDiscord;  botPatch['autowarn.antidiscord']  = patch.antiDiscord }
    if (patch.antiDiscordMute !== undefined) botPatch['antidiscord.mute_amount'] = patch.antiDiscordMute
    if (patch.antiMention !== undefined) { botPatch['antimention.enabled'] = patch.antiMention; botPatch['autowarn.antimention'] = patch.antiMention }
    if (patch.antiMentionLimit !== undefined) botPatch['antimention.limit'] = patch.antiMentionLimit
    if (patch.antiSelfbot !== undefined) { botPatch['antiselfbot.enabled'] = patch.antiSelfbot; botPatch['autowarn.antiselfbot'] = patch.antiSelfbot }
    if (patch.birthdayChannel !== undefined) botPatch.birthdayChannel = patch.birthdayChannel

    // Keep every saved field coherent with commands, including nested module settings.
    const gid = guild.id
    const s   = client.settings
    for (const [key, value] of Object.entries({ ...patch, ...botPatch })) s.set(gid, value, key)

    if (patch.leaveChannel   !== undefined) s.set(gid, patch.leaveChannel   || 'nochannel', 'leave.channel')
    if (patch.leaveMessage   !== undefined) s.set(gid, patch.leaveMessage,   'leave.msg')
    if (patch.muteRole       !== undefined) s.set(gid, patch.muteRole        || null, 'mute.roleId')

    s.ensure(gid, { antispam: {}, antilink: {}, anticaps: {}, antidiscord: {}, antimention: {}, antiselfbot: {}, autowarn: {} })
    s.set(gid, patch.antiSpam,  'autowarn.antispam')
    s.set(gid, patch.antiLinks, 'autowarn.antilinks')
    s.set(gid, patch.antiCaps,  'autowarn.anticaps')
    s.set(gid, patch.antiSpam  ? 1 : 0, 'antispam.enabled')
    s.set(gid, patch.antiLinks ? 1 : 0, 'antilink.enabled')
    s.set(gid, patch.antiCaps  ? 1 : 0, 'anticaps.enabled')
    s.set(gid, patch.antiDiscord,  'antidiscord.enabled')
    s.set(gid, patch.antiDiscord,  'autowarn.antidiscord')
    if (patch.antiDiscordMute !== undefined) s.set(gid, patch.antiDiscordMute, 'antidiscord.mute_amount')
    s.set(gid, patch.antiMention,  'antimention.enabled')
    s.set(gid, patch.antiMention,  'autowarn.antimention')
    if (patch.antiMentionLimit !== undefined) s.set(gid, patch.antiMentionLimit, 'antimention.limit')
    s.set(gid, patch.antiSelfbot,  'antiselfbot.enabled')
    s.set(gid, patch.antiSelfbot,  'autowarn.antiselfbot')

    if (patch.musicChannel !== undefined && client.musicsettings)
      client.musicsettings.set(gid, patch.musicChannel || null, 'channel')

    if (patch.autoEmbed !== undefined) s.set(gid, patch.autoEmbed ? (s.get(gid, 'autoembed') || []) : [], 'autoembed')
    if (patch.autoMeme  !== undefined) s.set(gid, patch.autoMeme  ? 'enabled' : 'disabled', 'automeme')
    if (patch.birthdayChannel !== undefined) s.set(gid, patch.birthdayChannel, 'birthdayChannel')

    await client.settings.flush()
    if (wantsJson) return res.json({ ok: true, saved: true })
    res.redirect(`/panel/?server=${guild.id}&view=configuration&saved=1`)
  })

  // ─── Stats page ────────────────────────────────────────────────────────────

  app.get('/stats/:guildId', requireAuth, (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.redirect('/panel/')
    if (!canManageGuild(req.session.user, req.params.guildId)) return res.redirect('/panel/?error=no_permission')
    return res.redirect(302, `/panel/?server=${encodeURIComponent(guild.id)}&view=stats`)
  })

  app.get('/api/guild/:guildId/stats', requireAuth, async (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, req.params.guildId)) return res.status(403).json({ error: 'no_permission' })

    let onlineCount = 0, idleCount = 0, dndCount = 0
    try {
      await guild.members.fetch()
      for (const [, m] of guild.members.cache) {
        const st = m.presence?.status || 'offline'
        if      (st === 'online') onlineCount++
        else if (st === 'idle')   idleCount++
        else if (st === 'dnd')    dndCount++
      }
    } catch {}

    const allCh = [...guild.channels.cache.values()]
    const Guild  = require('../database/schemas/GuildSchema')
    const gd     = await Guild.findOne({ guildId: guild.id }).lean() || {}
    const warnCount = Object.keys(gd.warns || {}).reduce((a,k) => a + (Array.isArray(gd.warns[k]) ? gd.warns[k].length : 0), 0)

    const topRoles = guild.roles.cache
      .filter(r => r.id !== guild.id && !r.managed && r.members.size > 0)
      .map(r => ({ name: r.name, color: r.hexColor !== '#000000' ? r.hexColor : '#5865F2', count: r.members.size }))
      .sort((a,b) => b.count - a.count).slice(0, 8)

    // Top inviters
    const inviteEntries = (client.invitesdb?.array() || [])
      .filter(e => e.guildId === guild.id && !e.bot)
      .map(e => {
        const m = guild.members.cache.get(e.id)
        return {
          id:       e.id,
          username: m?.user?.username || `Unknown`,
          avatar:   m?.user?.displayAvatarURL({ extension:'png', size:64, forceStatic:true }) || null,
          invites:  Math.max(0, (e.invites||0)-(e.fake||0)-(e.leaves||0)),
          total:    e.invites||0,
          fake:     e.fake||0,
          leaves:   e.leaves||0,
        }
      })
      .sort((a,b) => b.invites - a.invites)
      .slice(0, 10)

    return res.json({
      guild: {
        id: guild.id, name: guild.name, icon: guild.iconURL(), memberCount: guild.memberCount,
        onlineCount, idleCount, dndCount,
        offlineCount: guild.memberCount - onlineCount - idleCount - dndCount,
        textChannels:  allCh.filter(c => c.type === 0).length,
        voiceChannels: allCh.filter(c => c.type === 2).length,
        categories:    allCh.filter(c => c.type === 4).length,
        otherChannels: allCh.filter(c => ![0,2,4].includes(c.type)).length,
        channelCount:  allCh.length,
        roleCount:     guild.roles.cache.size,
        warnCount,
        ticketCount:   gd.ticketCount || 0,
      },
      topRoles,
      inviteLeaderboard: inviteEntries,
    })
  })

  // ─── Player page ───────────────────────────────────────────────────────────

  // /player migrado a /music (la app completa). Redirección permanente.
  app.get('/player/:guildId', requireAuth, (req, res) => res.redirect('/music/' + req.params.guildId))

  // ─── Música ────────────────────────────────────────────────────────────────
  app.get('/music/:guildId', requireAuth, (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.redirect('/dashboard')
    if (!canManageGuild(req.session.user, req.params.guildId))
      return res.redirect('/dashboard?error=no_permission')
    res.redirect(302, `/panel/?server=${encodeURIComponent(guild.id)}&view=music`)
  })

  // ─── Mi Biblioteca (favoritos/playlists/recientes/top) ───────────────────────
  app.get('/library/:guildId', requireAuth, (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.redirect('/panel/')
    if (!canManageGuild(req.session.user, req.params.guildId))
      return res.redirect('/panel/?error=no_permission')
    res.redirect(302, `/panel/?server=${encodeURIComponent(guild.id)}&view=library`)
  })

  // ─── Player API ─────────────────────────────────────────────────────────────

  app.get('/api/player/:guildId', requireAuth, (req, res) => {
    const guild = client.guilds.cache.get(req.params.guildId)
    if (!guild) return res.status(404).json({ error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guild.id)) return res.status(403).json({ error: 'no_permission' })
    const music = client.music
    if (!music) return res.json({ active: false })
    res.json(music.getPublicState?.(req.params.guildId) || { active: false })
  })

  app.get('/api/player/:guildId/queue', requireAuth, requireFreshGuildPermissions, (req, res) => {
    const guildId = req.params.guildId
    if (!canManageGuild(req.session.user, guildId)) return res.status(403).json({ error: 'no_permission' })
    const offset = Number(req.query.offset ?? 0), limit = Number(req.query.limit ?? 50)
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ error: 'invalid_page' })
    }
    const state = client.music?.getState(guildId)
    if (!state) return res.json({ revision: 0, total: 0, offset, tracks: [] })
    const { normalizePublicTrack } = require('../services/music/utils')
    res.json({ revision: state.revision, total: state.queue.length, offset,
      tracks: state.queue.slice(offset, offset + limit).map((row, index) => normalizePublicTrack(row, { pos: offset + index + 1 })) })
  })

  async function executePlayerAction(guildId, action, value) {
    const guild = client.guilds.cache.get(guildId)
    if (!guild) return { ok: false, error: 'guild_not_found' }
    const music = client.music
    if (!music) return { ok: false, error: 'no_music' }
    try {
      switch (action) {
        case 'pause':    if (typeof await music.pause(guildId) !== 'boolean') throw Error('control_unconfirmed'); break
        case 'skip':     if (await music.skip(guildId) !== true) throw Error('control_unconfirmed'); break
        case 'previous': if (await music.previous(guildId) !== true) throw Error('control_unconfirmed'); break
        case 'stop':     if ((await music.stop(guildId))?.stopped !== true) throw Error('control_unconfirmed'); break
        case 'shuffle':  if (typeof await music.shuffle(guildId) !== 'boolean') throw Error('control_unconfirmed'); break
        case 'autoplay': if (typeof music.setAutoplay(guildId) !== 'boolean') throw Error('control_unconfirmed'); break
        case 'loop': {
          if (!['none', 'track', 'queue'].includes(value)) return { ok: false, error: 'invalid_loop' }
          if (music.setLoop(guildId, value) !== value) throw Error('control_unconfirmed')
          break
        }
        case 'volume': {
          const amount = value === null || value === '' || value === undefined ? NaN : Number(value)
          if (await music.setVolume(guildId, amount) !== amount) throw Error('control_unconfirmed')
          break
        }
        case 'clearqueue': if (!Number.isSafeInteger(await music.clearQueue(guildId))) throw Error('control_unconfirmed'); break
        case 'filter': if (await music.setFilter(guildId, value) !== (value === 'off' ? 'none' : value)) throw Error('control_unconfirmed'); break
        case 'remove':   if (!await music.remove(guildId, require('../services/music/utils').parseQueuePosition(value))) throw Error('control_unconfirmed'); break
        case 'jump':     if (await music.jump(guildId, require('../services/music/utils').parseQueuePosition(value)) !== true) throw Error('control_unconfirmed'); break
        case 'move':     if (await music.move(guildId, require('../services/music/utils').parseQueuePosition(value?.from), require('../services/music/utils').parseQueuePosition(value?.to)) !== true) throw Error('control_unconfirmed'); break
        case 'seek': {
          const position = Number(value)
          if (!Number.isSafeInteger(position) || position < 0 || value === null || value === '') return { ok: false, error: 'invalid_position' }
          if (!Number.isSafeInteger((await music.seek(guildId, position))?.positionMs)) throw Error('control_unconfirmed')
          break
        }
        default: return { ok: false, error: 'unknown_action' }
      }
      return { ok: true, state: music.getPublicState(guildId) }
    } catch (e) {
      if (['jump', 'remove', 'move', 'clearqueue'].includes(action)) {
        const { localeFor, t } = require('../services/i18n')
        const keys = { music_jump_invalid: 'jumpInvalid', music_queue_invalid: 'jumpInvalid', music_queue_changed: 'jumpChanged', music_playback_cancelled: 'controlCancelled' }
        return { ok: false, error: t(localeFor(client, guildId), 'music.' + (keys[e?.code] || 'controlFailed')) }
      }
      return { ok: false, error: 'control_failed' }
    }
  }

  app.post('/api/player/:guildId/action', requireAuth, requireFreshGuildPermissions, async (req, res) => {
    const guildId = req.params.guildId
    if (!client.guilds.cache.get(guildId)) return res.json({ ok: false, error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guildId)) return res.json({ ok: false, error: 'no_permission' })
    const { action, value } = req.body
    res.json(await executePlayerAction(guildId, action, value))
  })

  app.get('/api/player/:guildId/top-tracks', requireAuth, async (req, res) => {
    const guildId   = req.params.guildId
    if (!canManageGuild(req.session.user, guildId))
      return res.json({ tracks: [] })
    try {
      const MusicHistory = require('../database/schemas/MusicHistorySchema')
      const tracks = await MusicHistory.find({ guildId }).sort({ plays: -1 }).limit(12).lean()
      res.json({
        tracks: tracks.map(t => ({
          type: 'track',
          title: t.title,
          author: t.author,
          artworkUrl: t.artworkUrl,
          length: t.length,
          uri: t.uri,
          plays: t.plays,
          sourceName: t.sourceName,
          albumName: t.albumName,
          releaseDate: t.releaseDate,
          isrc: t.isrc,
          requester: t.requester,
        })),
      })
    } catch {
      res.json({ tracks: [] })
    }
  })

  app.get('/api/player/:guildId/voice-channels', requireAuth, (req, res) => {
    const guildId   = req.params.guildId
    if (!canManageGuild(req.session.user, guildId))
      return res.status(403).json({ channels: [], error: 'forbidden' })
    const guild = client.guilds.cache.get(guildId)
    if (!guild) return res.json({ channels: [] })
    const channels = guild.channels.cache
      .filter(c => c.type === 2)
      .sort((a, b) => a.position - b.position)
      .map(c => ({ id: c.id, name: c.name, members: c.members.size }))
    res.json({ channels: [...channels.values()] })
  })

  app.post('/api/player/:guildId/preview', requireAuth, requireFreshGuildPermissions, async (req, res) => {
    const guildId   = req.params.guildId
    if (!canManageGuild(req.session.user, guildId))
      return res.json({ ok: false, error: 'no_permission' })
    const { uri } = req.body
    if (typeof uri !== 'string' || !uri || uri.length > 2000) return res.status(400).json({ ok: false, error: 'invalid_uri' })
    const music = client.music
    if (!music) return res.json({ ok: false, error: 'no_music' })
    try {
      const { normalizePublicTrack } = require('../services/music/utils')
      const identifier = uri.replace(/^spotify:(album|playlist):([A-Za-z0-9]{22})$/, 'https://open.spotify.com/$1/$2')
      const result = await music.search(identifier, req.session.user.username, { guildId }).catch(() => null)
      if (result && ['playlist', 'album'].includes(result.loadType)) {
        const tracks = (result.tracks || []).map(t => normalizePublicTrack(t)).filter(Boolean)
        if (tracks.length) return res.json({ ok: true, title: result.playlistName || 'Colección', tracks })
      }
      if (/^https?:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}\/)?(?:album|playlist)\/\d+/i.test(identifier)) {
        const dz = await require('../services/music/catalog/discover').fetchDeezerCollection(identifier).catch(() => null)
        if (dz?.tracks?.length) return res.json({ ok: true, title: dz.title, tracks: dz.tracks })
      }
      if (!result) return res.json({ ok: false, error: 'collection_unavailable' })
      if (!['playlist', 'album'].includes(result.loadType)) {
        return res.json({ ok: false, error: 'collection_not_supported' })
      }
      return res.json({ ok: false, error: 'collection_no_tracks' })
    } catch (e) {
      // Never pass upstream provider/transport exception messages to the browser.
      const { catalogFailure } = require('../services/music/catalog/errors')
      return res.json({ ok: false, error: 'collection_unavailable', reason: catalogFailure(e) })
    }
  })

  app.post('/api/player/:guildId/search', requireAuth, requireFreshGuildPermissions,
    require('./routes/music')({ client, canManageGuild }))

  app.post('/api/player/:guildId/add', requireAuth, requireFreshGuildPermissions, async (req, res) => {
    const guildId   = req.params.guildId
    const guild     = client.guilds.cache.get(guildId)
    if (!guild) return res.json({ ok: false, error: 'guild_not_found' })
    if (!canManageGuild(req.session.user, guildId))
      return res.json({ ok: false, error: 'no_permission' })
    const { uri, voiceChannelId, title: fallbackTitle, author: fallbackAuthor } = req.body
    if (!uri) return res.json({ ok: false, error: 'no_uri' })
    const music = client.music
    if (!music) return res.json({ ok: false, error: 'no_music' })

    let vcId = null
    if (voiceChannelId) {
      const vc = guild.channels.cache.get(voiceChannelId)
      if (!vc || vc.type !== 2) return res.json({ ok: false, error: 'invalid_voice_channel' })
      vcId = voiceChannelId
    } else {
      vcId = music.getState(guildId)?.voiceChannelId
    }
    if (!vcId) return res.json({ ok: false, error: 'no_voice_channel' })

    try {
      const textChannelId = music.getState(guildId)?.textChannelId || guild.systemChannelId || ''
      const sessionUser = req.session.user
      const webRequester = {
        id: sessionUser.id,
        username: sessionUser.globalName || sessionUser.username,
        avatarUrl: sessionUser.avatar
          ? `https://cdn.discordapp.com/avatars/${sessionUser.id}/${sessionUser.avatar}.png?size=64`
          : null,
      }
      let result = await music.play(guildId, vcId, textChannelId, uri, webRequester).catch(err => {
        console.warn('[Dashboard] /add direct play failed:', err?.message || err)
        return null
      })
      // If direct URI failed (deleted/unavailable/rate-limited), try fallback search by title/author or history
      if (!result) {
        let query = [fallbackTitle, fallbackAuthor].filter(Boolean).join(' ').trim()
        if (!query) {
          const MusicHistory = require('../database/schemas/MusicHistorySchema')
          const hist = await MusicHistory.findOne({ guildId, uri }).lean().catch(() => null)
          if (hist?.title) query = `${hist.title} ${hist.author || ''}`.trim()
        }
        if (query) {
          result = await music.play(guildId, vcId, textChannelId, query, webRequester).catch(() => null)
        }
      }
      if (!result) return res.json({ ok: false, error: 'no_results' })
      const isPlaylist  = result.result?.loadType === 'playlist'
      const nowPlaying  = !!result.state?.currentTrack && result.state.currentTrack?.info?.uri === result.result?.tracks?.[0]?.info?.uri
      res.json({ ok: true, added: isPlaylist ? result.result.tracks.length : 1, nowPlaying, playlistName: result.result?.playlistName, state: music.getPublicState(guildId) })
    } catch (e) {
      console.warn('[Dashboard] /add error:', e?.message || e)
      res.json({ ok: false, error: e?.code === 'music_search_busy' ? 'search_busy' : 'add_unavailable' })
    }
  })

  // ─── Socket.IO — Player state en tiempo real ────────────────────
  app.use((error, req, res, next) => {
    console.error('[Dashboard] Request failed:', req.path, error.message)
    if (res.headersSent) return next(error)
    if (req.path.startsWith('/api/')) return res.status(500).json({ ok: false, error: 'internal_error' })
    res.status(500).send('No se pudo completar la solicitud. Inténtalo de nuevo.')
  })

  const server = http.createServer(app)
  const io = new Server(server, {
    cors: { origin: BASE_URL, credentials: true },
    cookie: true,
  })

  io.engine.use(sessionMiddleware)

  const authorizeSocket = createSocketAuthorizer(fetchDiscordGuilds)
  io.use((socket, next) => {
    authorizeSocket(socket).then(() => next(), () => next(new Error('Unauthorized')))
  })
  const realtime = createMusicRealtime(io, client, authorizeSocket, { onAction: executePlayerAction })

  // Escuchar cambios de estado del player y emitir por Socket.IO
  client.on('playerStateUpdate', guildId => {
    const guild = client.guilds.cache.get(guildId)
    if (!guild) return
    const music = client.music
    if (!music) return
    realtime.publish(guildId, 'player:state', () => music.getPublicState?.(guildId) || { guildId, active: false })
  })

  // Tick de posición cada 500ms — delta ligero para guilds con reproductores activos y clientes escuchando
  setInterval(() => {
    const music = client.music
    if (!music?.playerStates) return
    for (const [guildId, state] of music.playerStates) {
      if (!state.currentTrack || state.paused) continue
      const rooms = io.sockets.adapter.rooms.get(`guild:${guildId}:music`)
      if (!rooms?.size) continue
      realtime.publish(guildId, 'player:tick', () => {
        const current = music.playerStates.get(guildId)
        if (!current?.currentTrack || current.paused) return null
        const snapshot = music.getPublicState(guildId, { queueLimit: 0 })
        return {
          tick: true,
          guildId,
          active: snapshot.active,
          sessionId: snapshot.sessionId,
          revision: snapshot.revision,
          playbackId: snapshot.playbackId,
          paused: snapshot.paused,
          status: snapshot.status,
          playbackRate: snapshot.playbackRate,
          clockRunning: snapshot.clockRunning,
          updatedAt: snapshot.updatedAt,
          elapsed: snapshot.current?.elapsed || 0,
          length: snapshot.current?.length || 0,
        }
      })
    }
  }, 500)

  server.listen(PORT, () => {
    console.log(`[Dashboard] Activo en ${BASE_URL} (puerto ${PORT})`.cyan)
  })
}
