const { AsyncLocalStorage } = require('node:async_hooks')
const { createHash, randomUUID } = require('node:crypto')
const { performance } = require('node:perf_hooks')
const emojiUi = require("../assets/system")
// Shared utility functions for the music system

// Own application emoji URL after upload; omit the author image while no ID exists.
const MUSIC_ICON = require('../assets/registry').registry.imageURL('motion.reproduciendo')

function cleanText(value, fallback = '') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function safeUrl(value) {
  const text = cleanText(value)
  if (!text || !/^https?:\/\//i.test(text)) return null
  try {
    const parsed = new URL(text)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null
  } catch {
    return null
  }
}

function clampMs(value, total = 0) {
  const ms = Math.max(0, Number(value || 0))
  return total > 0 ? Math.min(total, ms) : ms
}

function fmtMs(ms) {
  const s = Math.floor((ms || 0) / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  return `${m}:${String(sec).padStart(2,'0')}`
}

function progressBar(current, total, len = 17) {
  if (!total || total <= 0) return '▱'.repeat(len)
  const filled = Math.min(len, Math.round((current / total) * len))
  return '▰'.repeat(filled) + '▱'.repeat(len - filled)
}

const { platform } = require('./platforms')

function loopEmoji(loop) {
  if (loop === 'track') return emojiUi.owned('🔂')
  if (loop === 'queue') return emojiUi.owned('🔁')
  return emojiUi.owned('➡️')
}

function volEmoji(vol) {
  if (vol === 0) return emojiUi.owned('🔇')
  if (vol < 40)  return emojiUi.owned('🔉')
  return emojiUi.owned('🔊')
}

function filterLabel(f) {
  const m = {
    bassboost:'Bass Boost', nightcore:'Nightcore', '8d':'8D', vaporwave:'Vaporwave',
    lofi:'Lo-Fi', slowed:'Slowed', crystal:'Crystal', metal:'Metal',
    pop:'Pop', soft:'Soft', tremolo:'Tremolo', vibrato:'Vibrato',
  }
  return m[f] || null
}

function trackInfo(track) {
  const info = track?.info || track || {}
  const pluginInfo = track?.pluginInfo || info.pluginInfo || {}
  return { info, pluginInfo }
}

function trackArtwork(track) {
  const info = track?.info || track || {}
  const plug = track?.pluginInfo || {}
  const supplied = info.artworkUrl || info.thumbnail || plug.artworkUrl || plug.thumbnail
  if (supplied && /^https?:\/\//i.test(supplied)) return supplied
  const uri = String(info.uri || '')
  const match = uri.match(/(?:youtube\.com\/watch\?.*?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})(?:[^\w-]|$)/)
  const id = match?.[1] || (/youtube|ytdlp/i.test(info.sourceName || '') && /^[\w-]{11}$/.test(info.identifier || '') ? info.identifier : null)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}

function normalizePublicTrack(track, extra = {}) {
  const { info, pluginInfo } = trackInfo(track)
  const sourceName = cleanText(
    info.catalogSourceName || info.sourceName || pluginInfo.sourceName || extra.sourceName,
    'unknown',
  ).toLowerCase()
  const uri = cleanText(info.catalogUri || info.uri || info.url || pluginInfo.uri || pluginInfo.url)
  const artworkUrl = cleanText(
    info.artworkUrl || info.thumbnail || pluginInfo.artworkUrl || pluginInfo.thumbnail || extra.artworkUrl || trackArtwork(track),
  ) || null

  return {
    type:        extra.type || 'track',
    pos:         extra.pos,
    title:       cleanText(info.title  || info.name    || extra.title,  'Sin titulo'),
    author:      cleanText(info.author || pluginInfo.author || pluginInfo.artist || extra.author, 'Artista desconocido'),
    uri,
    artworkUrl,
    canvasUrl:   safeUrl(info.canvasUrl || pluginInfo.canvasUrl || extra.canvasUrl),
    length:      Number(info.length || info.durationMs || pluginInfo.durationMs || extra.length || 0),
    elapsed:     Number(extra.elapsed || 0),
    requester:   cleanText(info.requester || pluginInfo.requester || extra.requester),
    requesterAvatar: safeUrl(info.requesterAvatar || pluginInfo.requesterAvatar || extra.requesterAvatar),
    sourceName,
    albumName:   cleanText(info.albumName   || pluginInfo.albumName  || pluginInfo.album   || extra.albumName) || null,
    albumUrl:    cleanText(pluginInfo.albumUrl  || pluginInfo.albumUri  || extra.albumUrl)  || null,
    artistUrl:   cleanText(pluginInfo.artistUrl || pluginInfo.artistUri || extra.artistUrl) || null,
    releaseDate: cleanText(info.releaseDate  || pluginInfo.releaseDate  || extra.releaseDate) || null,
    isrc:        cleanText(info.isrc || pluginInfo.isrc || extra.isrc) || null,
    identifier:  cleanText(info.identifier || extra.identifier) || null,
    isStream:    Boolean(info.isStream || extra.isStream),
    isSeekable:  info.isSeekable !== false,
  }
}

function tracksFromResolve(res) {
  if (!res?.data || ['error','empty'].includes(res.loadType)) return []
  if (res.loadType === 'track')               return [res.data]
  if (['playlist','album'].includes(res.loadType)) return res.data?.tracks || []
  if (['search','SHORT'].includes(res.loadType))   return Array.isArray(res.data) ? res.data : []
  return []
}

function parseQueuePosition(value) {
  if (typeof value === 'string') {
    if (!/^\d+$/.test(value.trim())) return NaN
    value = Number(value.trim())
  }
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : NaN
}

function createActionQueue() {
  const context = new AsyncLocalStorage()
  const pending = new Map()
  function enqueue(guildId, operation) {
    const task = (pending.get(guildId) || Promise.resolve()).catch(() => {}).then(() => context.run(guildId, operation))
    pending.set(guildId, task)
    task.finally(() => { if (pending.get(guildId) === task) pending.delete(guildId) }).catch(() => {})
    return task
  }
  function run(guildId, operation) {
    if (context.getStore() === guildId) return operation()
    return enqueue(guildId, operation)
  }
  return { run, enqueue, drain: guildId => Promise.allSettled(guildId ? [pending.get(guildId)].filter(Boolean) : [...pending.values()]) }
}

async function measureRequest(guildId, entryPoint, operation, {
  now = () => performance.now(), write = row => console.warn('[Music] Request timing:', JSON.stringify(row)),
} = {}) {
  const start = now()
  let succeeded = false
  try { const result = await operation(); succeeded = true; return result }
  finally {
    const durationMs = Math.round(now() - start)
    if (durationMs >= 1000) write({ event: 'music_slow_request', requestId: randomUUID(), entryPoint,
      guild: createHash('sha256').update(String(guildId)).digest('hex').slice(0, 12), durationMs, succeeded })
  }
}

// Bounds local waiting; late provider results are ignored, not treated as cancelled remote requests.
async function lookupWithTimeout(lookup, timeoutMs = 8000, signal) {
  if (signal?.aborted) throw new Error('Music lookup cancelled')
  let timer, onAbort
  try {
    const waits = [
      Promise.resolve().then(lookup),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Music lookup timed out')), timeoutMs) }),
    ]
    if (signal) waits.push(new Promise((_, reject) => {
      onAbort = () => reject(new Error('Music lookup cancelled'))
      signal.addEventListener('abort', onAbort, { once: true })
      if (signal.aborted) onAbort()
    }))
    return await Promise.race(waits)
  } finally {
    clearTimeout(timer)
    if (onAbort) signal.removeEventListener('abort', onAbort)
  }
}

module.exports = { trackArtwork,
  cleanText, clampMs, fmtMs, progressBar, platform,
  loopEmoji, volEmoji, filterLabel, trackInfo,
  normalizePublicTrack, tracksFromResolve, MUSIC_ICON,
  parseQueuePosition, createActionQueue, measureRequest, lookupWithTimeout,
}
