const { NodeHealthMonitor } = require('nyxlink')
const { lookupWithTimeout } = require('../utils')

const nodeId = node => node?.identifier || node?.name || null
const isNodeLink = node => Boolean(node?.isNodeLink || node?.native?.isNodeLink)
const isNodeReady = node => Boolean(node && ((NodeHealthMonitor.available(node) && node.sessionId) || (node.connected === undefined && node.state === 1 && node.sessionId)))

async function loadNodeTracks(node, query, options) {
  if (node?.rest?.loadTracks) {
    // NodeLink requires a display segment even when Apple returns only an ID.
    const identifier = isNodeLink(node) && typeof query === 'string'
      ? query.replace(/^(https:\/\/music\.apple\.com\/[a-z]{2}\/(?:artist|album))\/(\d+)$/, '$1/_/$2') : query
    const result = await node.rest.loadTracks(identifier, options)
    // NodeLink returns Apple artist tops as a collection with type artist.
    return isNodeLink(node) && result?.loadType === 'artist' ? { ...result, loadType: 'playlist' } : result
  }
  if (node?.rest?.resolve) return node.rest.resolve(query, options)
  throw new Error('Music node unavailable')
}

async function requestNodePlugin(node, endpoint, options = {}) {
  if (node?.rest?.fetch) return node.rest.fetch({ endpoint, options })
  if (endpoint === '/info') return node?.info || node?.rest?.getInfo?.()
  if (!/^\/(?:loadsearch|lyrics|sessions\/[^/]+\/players\/\d+\/sponsorblock\/categories)(?:\?|$)/.test(endpoint)) throw Error('unsupported_node_plugin_route')
  if (!node?.rest?.url) throw Error('node_plugin_unavailable')
  const base = new URL(node.rest.url), url = new URL('/v4' + endpoint, base)
  for (const [key, value] of Object.entries(options.params || {})) if (value != null) url.searchParams.set(key, value)
  if (url.origin !== base.origin) throw Error('invalid_node_plugin_route')
  const response = await fetch(url, { method: options.method || 'GET', headers: { Authorization: node.password, ...options.headers },
    body: options.body == null ? undefined : JSON.stringify(options.body), signal: options.signal || AbortSignal.timeout(8000) })
  if (!response.ok) throw Object.assign(Error('node_plugin_unavailable'), { status: response.status })
  return response.status === 204 ? null : response.json()
}

// NyxLink's resolver hook keeps standard LavaSrc prefixes available on Java
// nodes; its built-in feature gate otherwise classifies them as NodeLink-only.
function resolveLavaSrcSearch({ query, source, signal }, node) {
  if (isNodeLink(node) || !['spsearch', 'amsearch'].includes(source)) return null
  return node.rest.loadTracks(`${source}:${query}`, { signal, timeoutMs: node.manager.options.search?.timeoutMs || 8000 })
}

function createNodePool(entries, { preferenceFor = () => 'auto', now = Date.now, defaultNodeId = 'auto' } = {}) {
  const registry = new Map(entries.map(entry => [entry.id, entry]))
  if (defaultNodeId !== 'auto' && (!registry.get(defaultNodeId)?.enabled || registry.get(defaultNodeId)?.visibility !== 'public')) throw new Error('invalid_default_node')
  const cooldowns = new Map(), pins = new Map(), information = new Map(), inspections = new Map(), pings = new Map()
  let manager, disposed = false, pingTimer = null, pendingPingRun = null
  const PING_STALE_MS = 8000
  const PING_TIMEOUT_MS = 900
  const publicId = id => registry.get(id)?.visibility === 'public' ? id : 'auto'
  function available(name) {
    const node = manager?.nodes.nodes.get(name)
    return Boolean(registry.get(name)?.enabled && node && NodeHealthMonitor.available(node) && node.sessionId && (cooldowns.get(name) || 0) <= now())
  }
  function candidates(guildId, { preference = preferenceFor(guildId), exclude = [] } = {}) {
    const preferred = pins.get(guildId) || (preference === 'auto' ? defaultNodeId : preference)
    const nodeScore = node => (node.getPenalties?.() || 0) * 10 + (pings.get(node.identifier)?.ping ?? 250)
    return [...(manager?.nodes.nodes.values() || [])].filter(node => available(node.identifier) && !exclude.includes(node.identifier))
      .sort((a, b) => Number(b.identifier === preferred) - Number(a.identifier === preferred) ||
        Number(registry.get(a.identifier).visibility !== 'private') - Number(registry.get(b.identifier).visibility !== 'private') ||
        nodeScore(a) - nodeScore(b) ||
        registry.get(a.identifier).priority - registry.get(b.identifier).priority)
  }
  async function readInfo(name) {
    const node = manager?.nodes.nodes.get(name)
    if (!node?.rest) return
    const sessionId = node.sessionId
    const inspection = {}
    inspections.set(name, inspection)
    try {
      const info = node.info || await node.rest.getInfo()
      if (!disposed && inspections.get(name) === inspection && manager.nodes.nodes.get(name) === node && node.sessionId === sessionId && info && Array.isArray(info.sourceManagers)) information.set(name, { node, sessionId, info })
    } catch { /* A provider can connect while optional capability inspection is unavailable. */ }
  }
  function currentInfo(name) {
    const saved = information.get(name), node = manager?.nodes.nodes.get(name)
    return saved?.node === node && saved?.sessionId === node?.sessionId ? saved?.info : undefined
  }
  async function pingNode(name) {
    const node = manager?.nodes.nodes.get(name)
    if (disposed || !node || node.destroyed || typeof node.ping !== 'function') return null
    if (!NodeHealthMonitor.available(node) || !node.sessionId) return null
    let timer
    try {
      const rtt = await Promise.race([
        node.ping(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('ping_timeout')), PING_TIMEOUT_MS)
        }),
      ])
      if (!Number.isFinite(rtt) || rtt < 0) return null
      const entry = { ping: Math.round(rtt), measuredAt: now() }
      pings.set(name, entry)
      return entry.ping
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }
  function measurePings(force = false) {
    if (disposed || !manager) return Promise.resolve()
    if (pendingPingRun) return pendingPingRun
    const current = now()
    const targets = entries
      .filter((entry) => entry.enabled && entry.visibility === 'public')
      .map((entry) => entry.id)
      .filter((id) => force || !pings.has(id) || current - pings.get(id).measuredAt >= PING_STALE_MS)
    if (targets.length === 0) return Promise.resolve()
    pendingPingRun = Promise.allSettled(targets.map((id) => pingNode(id))).finally(() => {
      pendingPingRun = null
    })
    return pendingPingRun
  }
  function formatNodeStats(id, node) {
    const stats = node?.stats
    const pingEntry = pings.get(id)
    const rawLoad = Number.isFinite(stats?.cpu?.lavalinkLoad)
      ? stats.cpu.lavalinkLoad
      : Number.isFinite(stats?.cpu?.systemLoad)
        ? stats.cpu.systemLoad
        : null
    const cpuLoad = rawLoad === null ? null : Math.round((rawLoad <= 1.5 ? rawLoad * 100 : rawLoad) * 10) / 10
    const memoryMb = Number.isFinite(stats?.memory?.used) ? Math.round(stats.memory.used / (1024 * 1024)) : null
    const penalties = typeof node?.getPenalties === 'function' ? (() => { try { return node.getPenalties() } catch { return null } })() : null
    return {
      ping: available(id) ? (pingEntry?.ping ?? null) : null,
      players: Number.isFinite(stats?.players) ? stats.players : null,
      playingPlayers: Number.isFinite(stats?.playingPlayers) ? stats.playingPlayers : null,
      cpuLoad,
      memoryMb,
      uptime: Number.isFinite(stats?.uptime) ? stats.uptime : null,
      penalties: Number.isFinite(penalties) ? penalties : null,
    }
  }
  function onReady(node) {
    cooldowns.delete(node.identifier)
    information.delete(node.identifier)
    readInfo(node.identifier)
    pingNode(node.identifier).catch(() => {})
  }
  function view(guildId, { includePrivate = false } = {}) {
    const active = manager?.players.get(guildId)?.node || candidates(guildId)[0]
    return {
      preferenceId: publicId(preferenceFor(guildId)),
      currentId: includePrivate ? nodeId(active) : publicId(nodeId(active)),
      nodes: entries.filter(entry => includePrivate || entry.visibility === 'public').map(entry => {
        const node = manager?.nodes.nodes.get(entry.id)
        return {
          id: entry.id,
          label: entry.label,
          visibility: entry.visibility,
          status: !entry.enabled ? 'disabled' : available(entry.id) ? 'online' : node && !node.destroyed ? 'connecting' : 'offline',
          version: currentInfo(entry.id)?.version?.semver || null,
          ...formatNodeStats(entry.id, node),
        }
      }),
    }
  }
  function validateSelection(id) {
    if (id === 'auto') return id
    const entry = registry.get(id)
    if (!entry || entry.visibility !== 'public' || !entry.enabled) throw new Error('node_not_available')
    if (!available(id)) throw new Error('node_unavailable')
    return id
  }
  function pluginState(name, plugin) {
    const plugins = currentInfo(name)?.plugins
    if (!Array.isArray(plugins)) return 'unknown'
    return plugins.some(value => typeof value?.name === 'string' &&
      value.name.toLowerCase().includes(String(plugin).toLowerCase())) ? 'supported' : 'unsupported'
  }
  function sourceState(name, source) {
    const sources = currentInfo(name)?.sourceManagers
    if (!Array.isArray(sources) || !sources.every(value => typeof value === 'string')) return 'unknown'
    const aliases = source === 'ytmusic' ? ['youtube', 'youtubemusic', 'ytmusic', 'ytdlp'] : source === 'youtube' ? ['youtube', 'ytdlp'] : [source]
    return sources.some(value => aliases.includes(value.toLowerCase())) ? 'supported' : 'unsupported'
  }
  return {
    attach(value) {
      manager = value
      manager.on('nodeReady', onReady)
      for (const name of manager.nodes.nodes.keys()) readInfo(name)
      measurePings(true).catch(() => {})
      if (!pingTimer) {
        pingTimer = setInterval(() => { measurePings(false).catch(() => {}) }, 15000)
        pingTimer.unref?.()
      }
    },
    candidates, choose: (guildId, options) => candidates(guildId, options)[0], view, validateSelection,
    measurePings,
    pin(guildId, name) { if (!registry.has(name)) throw new Error('node_not_available'); pins.set(guildId, name) },
    unpin: guildId => pins.delete(guildId),
    fail: name => cooldowns.set(name, now() + 30000), recover: name => cooldowns.delete(name),
    pluginState, sourceState,
    supportsPlugin: (name, plugin) => pluginState(name, plugin) === 'supported',
    dispose() {
      disposed = true
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null }
      manager?.off('nodeReady', onReady)
      pins.clear(); cooldowns.clear(); information.clear(); inspections.clear(); pings.clear()
    },
  }
}
async function resolveWithTimeout(node, query, timeoutMs = 8000, signal) {
  if (!node?.rest) throw new Error('Music node unavailable')
  return lookupWithTimeout(() => loadNodeTracks(node, query), timeoutMs, signal)
}

module.exports = { createNodePool, nodeId, isNodeLink, isNodeReady, loadNodeTracks, resolveWithTimeout, requestNodePlugin, resolveLavaSrcSearch }
