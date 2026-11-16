const net = require('node:net')
const { Manager, Connectors } = require('nyxlink')
const { loadNodeConfig } = require('./config')
const { createNodePool, resolveLavaSrcSearch, requestNodePlugin, nodeId } = require('./')

function toManagerNode(entry) {
  const url = new URL('http://' + entry.url)
  return { identifier: entry.id, host: url.hostname, port: Number(url.port), password: entry.auth, secure: entry.secure, priority: entry.priority }
}

function probeTcpNode(entry, timeoutMs = 800) {
  const url = new URL('http://' + entry.url)
  return new Promise(resolve => {
    const socket = net.createConnection({ host: url.hostname, port: Number(url.port) })
    let settled = false
    const finish = ok => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

function attachPrivateNode(manager, entry) {
  if (manager.destroyed || manager.nodes.nodes.has(entry.id)) return
  const nodeConfig = toManagerNode(entry)
  if (manager.initialized) {
    manager.nodes.add(nodeConfig)
    manager.nodes.nodes.get(entry.id)?.connect()
  } else if (!manager.nodes.nodeConfigs.some(node => node.identifier === entry.id)) {
    manager.nodes.nodeConfigs.push(nodeConfig)
  }
}

function scheduleAutoPrivateProbes({ manager, privateEntries, probeNode, delaysMs, probeTimers, isDisposed }) {
  const pending = new Map(privateEntries.map(entry => [entry.id, entry]))
  const runProbe = async () => {
    if (isDisposed() || manager.destroyed || pending.size === 0) return
    for (const [id, entry] of [...pending.entries()]) {
      if (isDisposed() || manager.destroyed) return
      if (await probeNode(entry)) {
        pending.delete(id)
        attachPrivateNode(manager, entry)
      }
    }
  }
  for (const delay of delaysMs) {
    if (delay <= 0) {
      runProbe()
      continue
    }
    const timer = setTimeout(() => {
      probeTimers.delete(timer)
      runProbe()
    }, delay)
    timer.unref?.()
    probeTimers.add(timer)
  }
}

function initializeNodes(client, config, options = {}) {
  const env = options.env || process.env
  const privateMode = String(env.LAVALINK_PRIVATE_ENABLED ?? 'auto').toLowerCase()
  const entries = loadNodeConfig({ env, legacyNodes: config.clientsettings?.nodes || [] })
  const enabledEntries = entries.filter(entry => entry.enabled)
  if (!enabledEntries.length) throw Error('no_audio_nodes_configured')
  const publicEntries = enabledEntries.filter(entry => entry.visibility === 'public')
  const privateEntries = enabledEntries.filter(entry => entry.visibility === 'private')
  const deferPrivateAuto = privateMode === 'auto' && publicEntries.length > 0 && privateEntries.length > 0
  const initialEntries = deferPrivateAuto ? publicEntries : enabledEntries

  const manager = new Manager({
    nodes: initialEntries.map(toManagerNode),
    options: {
      database: { type: 'memory' }, resume: true, resumeTimeout: 60000,
      spotify: { enabled: false }, deezer: { enabled: false },
      node: { selectionStrategy: 'leastLoad', autoMovePlayers: true, avoidUnhealthyNodes: true,
        retryAmount: 20, retryDelay: 5000, failover: { maxAttempts: 3, retryDelayMs: 250, preserveOnFailure: true } },
      search: { defaultPlatform: 'youtubemusic', resultLimit: 50, timeoutMs: 8000, resolver: resolveLavaSrcSearch },
      sources: { disabledSources: ['jiosaavn', 'soundcloud', 'deezer', 'pornhub', 'soundgasm', 'hentai', 'nsfw', 'tts'] },
      defaultPlayer: { selfDeaf: true, autoPlay: false, historySize: 10 },
      playerHealth: { checkInterval: 30000, silenceTimeout: 120000, maxStuckCount: 4, maxSilentCount: 3, autoRecover: true, resumeDebounce: 1500 },
      voiceConnection: { timeout: 15000, autoReconnect: true, maxReconnectAttempts: 3, reconnectDelay: 2500 },
      trackHandling: { autoSkipOnError: false, skipStuckTracks: false, retryFailedTracks: true, maxRetryAttempts: 3 },
    },
  })
  client.nyxlink = manager
  const requestedDefault = env.LAVALINK_DEFAULT_NODE || config.clientsettings?.defaultNodeId || 'auto'
  const defaultNodeId = requestedDefault === 'auto' || entries.some(entry => entry.id === requestedDefault && entry.enabled && entry.visibility === 'public')
    ? requestedDefault : 'auto'
  if (defaultNodeId !== requestedDefault) console.warn(`[Audio] Nodo predeterminado ${requestedDefault} no disponible; se usará Auto.`)
  const pool = createNodePool(entries, { defaultNodeId,
    preferenceFor: guildId => (guildId ? client.music?.getState(guildId)?.nodePreference : null) || 'auto' })
  client.nodePool = pool
  pool.attach(manager)
  const search = manager.search.bind(manager)
  manager.search = async query => {
    const result = await search(query)
    const { viewTrack } = require('../tracks')
    result.tracks = result.tracks.filter(track => require('./config').allowedMusicTrack(viewTrack(track)))
    return result
  }
  manager.on('nodeReady', node => {
    pool.recover(node.identifier)
    const name = entries.find(e => e.id === node.identifier)?.visibility === 'private' ? 'interno' : node.identifier
    console.info(`${'[Audio]'.cyan.bold} ${'Nodo disponible:'.green} ${String(name).white.bold}`)
  })
  manager.on('nodeError', (node, error) => {
    const id = node?.identifier
    pool.fail(id)
    const label = entries.find(e => e.id === id)?.visibility === 'private' ? 'interno' : (id || 'desconocido')
    console.warn(`${'[Audio]'.yellow.bold} ${`Error en nodo ${label}:`.yellow} ${error?.message || 'Conexión no disponible'}`)
  })
  manager.on('nodeDisconnect', node => pool.fail(node.identifier))
  manager.use(new Connectors.DiscordJs(), client)

  const probeTimers = new Set()
  let disposed = false
  if (deferPrivateAuto) {
    scheduleAutoPrivateProbes({
      manager,
      privateEntries,
      probeNode: options.probeNode || probeTcpNode,
      delaysMs: options.autoProbeDelaysMs || [0, 3000, 8000, 15000, 30000, 45000],
      probeTimers,
      isDisposed: () => disposed,
    })
  }
  client.stopNodes = () => {
    disposed = true
    for (const timer of probeTimers) clearTimeout(timer)
    probeTimers.clear()
    return pool.dispose()
  }
  return pool
}
async function configureSponsorBlock(player, pool) {
  const node = player?.node
  if (!node?.sessionId || !pool?.supportsPlugin(nodeId(node), 'sponsorblock')) return
  try {
    await requestNodePlugin(node, '/sessions/' + encodeURIComponent(node.sessionId) + '/players/' + encodeURIComponent(player.guildId) + '/sponsorblock/categories',
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'music_offtopic'] })
  } catch { console.warn('[Music] SponsorBlock no disponible en la conexión actual') }
}
module.exports = { initializeNodes, configureSponsorBlock }
