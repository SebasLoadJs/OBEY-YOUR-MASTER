const { ActivityType } = require('discord.js')
const { createFileSettings } = require('../../bot/setup/files')
const { readOwnerIds } = require('../../bot/setup/owner')
const { requireSetupAccess } = require('../../bot/setup/access')
const { globalConfigurationFile } = require('./global')
const { statusSchema, statusPatchSchema } = require('./schema')

const statusFile = globalConfigurationFile('status.json'), configFile = globalConfigurationFile('config.json')
const fail = code => { throw Object.assign(new Error(code), { code }) }
const runtimes = new WeakMap()
const activityTypes = {
  PLAYING: ActivityType.Playing, LISTENING: ActivityType.Listening,
  WATCHING: ActivityType.Watching, STREAMING: ActivityType.Streaming, COMPETING: ActivityType.Competing,
}
const bounded = value => String(value).slice(0, 128).replace(/[\uD800-\uDBFF]$/u, '')
const count = value => Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : 0

function renderStatusText(client, template) {
  const config = client.config || require('../../config/config.json'), guilds = [...(client.guilds?.cache?.values() || [])]
  const created = new Date(client.user?.createdTimestamp), valid = Number.isFinite(created.getTime())
  const compact = value => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count(value))
  const time = valid ? created.toISOString().slice(11, 19) : '—'
  const values = {
    prefix: config.prefix, guildcount: compact(guilds.length), membercount: compact(guilds.reduce((sum, guild) => sum + count(guild.memberCount), 0)),
    created: valid ? created.toLocaleDateString('en-GB', { timeZone: 'UTC' }) : '—', createdtime: time, createdime: time,
    name: client.user?.username || 'OBEY', tag: client.user?.tag || client.user?.username || 'OBEY', commands: client.commands?.size || 0,
    usedcommands: compact(client.stats?.get?.('global', 'commands')), songsplayed: compact(client.stats?.get?.('global', 'songs')),
  }
  return bounded(String(template).replace(/\{([a-zA-Z]+)\}/g, (token, key) => Object.hasOwn(values, key) ? String(values[key]) : token))
}

function createBotStatusRuntime(client, { timers = { setInterval, clearInterval, setTimeout, clearTimeout } } = {}) {
  let interval, advertisement, second = false, closed = false, started = false
  function clearAd() { if (advertisement !== undefined) timers.clearTimeout(advertisement); advertisement = undefined }
  function send(activities, presence) {
    if (closed || client._shuttingDown) return false
    if (client.isReady?.() === false) { client.botStatusDelivery = 'failed'; return false }
    try { client.user.setPresence({ activities, status: presence }); client.botStatusDelivery = 'queued'; return true }
    catch { client.botStatusDelivery = 'failed'; console.warn('[BotStatus] presence_request_failed'); return false }
  }
  function apply({ rotate = false } = {}) {
    clearAd()
    if (closed || client._shuttingDown) return false
    try {
      const parsed = statusSchema.safeParse((client.config || require('../../config/config.json')).status)
      if (!parsed.success) { client.botStatusDelivery = 'failed'; return false }
      const status = parsed.data
      if (started && !rotate) {
        if (interval !== undefined) timers.clearInterval(interval)
        interval = timers.setInterval(() => apply({ rotate: true }), 90000)
        interval?.unref?.()
      }
      second = rotate ? !second : false
      const activity = { name: renderStatusText(client, second ? status.text2 : status.text), type: activityTypes[status.type], ...(status.type === 'STREAMING' ? { url: status.url } : {}) }
      const requested = send([activity], status.presence)
      if (started && client.ad?.enabled) {
        advertisement = timers.setTimeout(() => {
          advertisement = undefined
          if (!client.ad?.enabled || !client.ad.statusad || closed || client._shuttingDown) return
          send([client.ad.statusad], (client.config || require('../../config/config.json')).status.presence || 'online')
        }, 75000)
        advertisement?.unref?.()
      }
      return requested
    } catch { client.botStatusDelivery = 'failed'; console.warn('[BotStatus] presence_request_failed'); return false }
  }
  return {
    apply,
    start() { if (closed || started) return; started = true; apply() },
    stop() { closed = true; clearAd(); if (interval !== undefined) timers.clearInterval(interval); interval = undefined },
  }
}

function botStatusRuntime(client) {
  if (!runtimes.has(client)) { const runtime = createBotStatusRuntime(client); runtimes.set(client, runtime); client.stopBotStatus = runtime.stop }
  return runtimes.get(client)
}

function createBotStatusSettings(client, context, { file = statusFile, ownerFile = configFile } = {}) {
  const repository = createFileSettings(client, {
    file,
    fields: { status: { default: statusSchema.parse((client.config || require('../../config/config.json')).status), schema: statusSchema } },
    async authorize() {
      const authorizeActor = async () => { if (!/^\d{17,20}$/.test(context.actorId || '') || !(await readOwnerIds(ownerFile)).includes(context.actorId)) fail('setup_denied') }
      try { await requireSetupAccess(client, { ...context, authorizeActor }) }
      catch (error) { fail(['setup_denied', 'setup_actor_permissions', 'setup_channel_access', 'setup_bot_permissions'].includes(error.message) ? 'setup_denied' : 'setup_unavailable') }
    },
    publish(next) {
      const status = structuredClone(next.status)
      if (file === statusFile) require('../../config/config.json').status = status
      if (client.config) client.config.status = status
      botStatusRuntime(client).apply()
    },
  })
  const project = value => ({ values: statusSchema.parse(value.values.status), revision: value.revision })
  return {
    async read() { return project(await repository.read()) },
    async save(_key, input, revision) {
      const patch = statusPatchSchema.safeParse(input)
      if (!patch.success) fail('invalid_setup')
      const before = await repository.read()
      if (before.revision !== revision) fail('setup_conflict')
      const next = statusSchema.safeParse({ ...before.values.status, ...patch.data })
      if (!next.success) fail('invalid_setup')
      return project(await repository.save(null, { status: next.data }, revision))
    },
  }
}

module.exports = { createBotStatusSettings, createBotStatusRuntime, botStatusRuntime, renderStatusText }
