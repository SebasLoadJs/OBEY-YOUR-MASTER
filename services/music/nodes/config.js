const fs = require('node:fs')
const net = require('node:net')
const path = require('node:path')
const { isYouTubeShort, isYouTubeChannel } = require('../recordings')
const ADULT_SOURCES = new Set(['pornhub', 'soundgasm', 'hentai', 'nsfw'])
// HTTP is the transport for radio; ytdlp is the existing YouTube audio adapter.
const MUSIC_SOURCES = new Set(['youtube', 'ytmusic', 'youtubemusic', 'ytdlp', 'spotify', 'applemusic', 'deezer', 'soundcloud', 'qobuz', 'http'])
function assertMusicQuery(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) throw new Error('invalid_music_query')
  const query = value.trim()
  if (/^[a-z][a-z0-9]*search:/i.test(query) && !/^(?:ytsearch|ytmsearch|spsearch|amsearch|dzsearch|scsearch|qbsearch):/i.test(query)) throw new Error('source_not_allowed')
  if (isYouTubeShort(query)) throw new Error('Los Shorts no se reproducen. Busca el título y el artista o envía el enlace de la canción completa.')
  if (/^(?:tts|speak|ftts|flowerytts|reddit|tiktok|clypit|yarn):/i.test(query)) throw new Error('source_not_allowed')
  if (/^(?:pornhub|phsearch|soundgasm|hentai|nsfw):/i.test(query)) throw new Error('source_not_allowed')
  if (/^https?:\/\//i.test(query)) {
    const host = new URL(query).hostname.toLowerCase()
    if (/(^|\.)(?:pornhub\.(?:com|org)|soundgasm\.net|xvideos\.com|xnxx\.com|redtube\.com|youporn\.com)$/.test(host)) throw new Error('source_not_allowed')
  }
  return query
}
function allowedMusicTrack(track) {
  const info = track?.info || track
  if (!info || typeof info !== 'object' || isYouTubeShort(track) || isYouTubeChannel(track)) return false
  const source = String(info?.sourceName || '').toLowerCase()
  if (ADULT_SOURCES.has(source) || source && !MUSIC_SOURCES.has(source) || info?.isExplicit === true || info?.explicit === true || track?.pluginInfo?.isExplicit === true || track?.pluginInfo?.explicit === true || info?.nsfw === true) return false
  try { if (info?.uri) assertMusicQuery(info.uri); return true } catch { return false }
}
function validateNodes(values) {
  if (!Array.isArray(values) || values.length > 20) throw new Error('invalid_node_registry')
  const ids = new Set()
  return Object.freeze(values.map((value, index) => {
    if (!value || typeof value !== 'object') throw new Error('invalid_node')
    const id = value.id
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{1,40}$/.test(id) || ids.has(id)) throw new Error('invalid_node_id')
    ids.add(id)
    if (!['private', 'public'].includes(value.visibility)) throw new Error('invalid_node_visibility')
    if (value.visibility === 'public' && id.startsWith('private-')) throw new Error('reserved_node_id')
    const host = value.host
    if (typeof host !== 'string' || host.length > 253 || !/^[a-zA-Z0-9.:-]+$/.test(host) || (!net.isIP(host) && !/^[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*$/.test(host))) throw new Error('invalid_node_host')
    const port = Number(value.port || (value.secure ? 443 : 2333))
    if (value.port === 0 || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('invalid_node_port')
    if (typeof value.secure !== 'boolean' || value.visibility === 'public' && !value.secure) throw new Error('public_node_requires_tls')
    if (typeof value.password !== 'string' || !value.password.trim() || value.password.length > 2048) throw new Error('missing_node_credentials')
    if (value.label !== undefined && (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 60)) throw new Error('invalid_node_label')
    const priority = value.priority ?? index + 10
    if (!Number.isFinite(priority) || priority < 0 || priority > 1000) throw new Error('invalid_node_priority')
    return Object.freeze({ id, name: id, label: value.label || id, url: (net.isIP(host) === 6 ? '[' + host + ']' : host) + ':' + port,
      auth: value.password, secure: value.secure, visibility: value.visibility, priority, enabled: value.enabled !== false })
  }))
}
function loadNodeConfig({ env = process.env, legacyNodes = [], readFile = file => fs.readFileSync(file, 'utf8') } = {}) {
  const values = []
  const privateEnabled = String(env.LAVALINK_PRIVATE_ENABLED ?? 'auto').toLowerCase()
  if (!['true', 'false', 'auto'].includes(privateEnabled)) throw new Error('invalid_private_node_setting')
  const allowPrivate = privateEnabled !== 'false'
  const configured = legacyNodes.map((node, index) => {
    const local = ['127.0.0.1', 'localhost', '::1'].includes(String(node.host || '').toLowerCase())
    const visibility = node.visibility || (local || !node.secure ? 'private' : 'public')
    const slug = String(node.identifier || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    return { id: node.id || (/^[a-z][a-z0-9-]{1,40}$/.test(slug) ? slug : `node-${index + 1}`),
      label: node.label || node.identifier, host: node.host, port: node.port, password: node.password,
      secure: typeof node.secure === 'string' ? node.secure.toLowerCase() === 'true' : Boolean(node.secure),
      visibility, priority: node.priority ?? index + 10, enabled: node.enabled }
  })
  const activeConfigured = configured.filter(node => privateEnabled !== 'auto' || node.visibility !== 'private' || String(node.password || '').trim())
  values.push(...activeConfigured)
  const hasLocalNode = activeConfigured.some(node => node.visibility === 'private')
  const hasEnvCredentials = Boolean(env.LAVALINK_HOST && String(env.LAVALINK_PASSWORD || '').trim())
  if (allowPrivate && !hasLocalNode && configured.length === 0 && hasEnvCredentials) {
    values.push({ id: 'private-primary', label: 'Principal interno', host: env.LAVALINK_HOST, port: Number(env.LAVALINK_PORT || 2333), password: env.LAVALINK_PASSWORD,
      secure: String(env.LAVALINK_SECURE || 'false').toLowerCase() === 'true', visibility: 'private', priority: 0 })
  }
  const text = readFile(path.join(__dirname, 'registry.json'))
  if (Buffer.byteLength(text) > 100000) throw new Error('node_registry_too_large')
  const registry = JSON.parse(text)
  if (registry.version !== 1 || !Array.isArray(registry.nodes)) throw new Error('invalid_node_registry_version')
  const registryIds = new Set(registry.nodes.map(node => node.id))
  const registryHosts = new Set(registry.nodes.map(node => `${String(node.host).toLowerCase()}:${node.port}`))
  const merged = [...values.filter(node => !registryIds.has(node.id) && !registryHosts.has(`${String(node.host).toLowerCase()}:${node.port}`)), ...registry.nodes]
  return validateNodes(allowPrivate ? merged : merged.filter(node => node.visibility === 'public'))
}
module.exports = { validateNodes, loadNodeConfig, assertMusicQuery, allowedMusicTrack }
