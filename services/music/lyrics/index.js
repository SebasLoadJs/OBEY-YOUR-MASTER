// Shared recording-aware lyrics lookup for Discord and the dashboard.
const https = require('https')
const { nodeId, isNodeLink, requestNodePlugin } = require('../nodes')

// Bound provider work independently of sockets: DNS/connect/read all share one deadline.
function requestJson(transport, options, { timeoutMs = 8000, maxBytes = 512 * 1024 } = {}) {
  return new Promise((resolve, reject) => {
    let request, settled = false, bytes = 0
    const chunks = []
    function finish(error, value) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
    function abort(error) { finish(error); request?.destroy(error) }
    const timer = setTimeout(() => abort(new Error('lyrics provider timeout')), timeoutMs)
    try {
      request = transport.get(options, response => {
        response.on('error', finish)
        response.on('aborted', () => finish(new Error('lyrics response aborted')))
        response.on('data', chunk => {
          if (settled) return
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
          bytes += buffer.length
          if (bytes > maxBytes) { abort(new Error('lyrics response too large')); return }
          chunks.push(buffer)
        })
        response.on('end', () => {
          if (settled) return
          if (response.statusCode !== 200) return finish(new Error(`lyrics HTTP ${response.statusCode}`))
          try { finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8'))) }
          catch { finish(new Error('invalid lyrics JSON')) }
        })
      })
      request.on('error', finish)
    } catch (error) { finish(error) }
  })
}

function normalizeWordTokens(rawWords) {
  if (!Array.isArray(rawWords) || rawWords.length === 0) return []
  const words = []
  for (const w of rawWords) {
    const text = String(w?.text ?? w?.word ?? w?.syllable ?? '')
    const ms = Number(w?.timestamp ?? w?.time ?? w?.startTime ?? w?.ms)
    if (!text.trim() || !Number.isFinite(ms) || ms < 0) continue
    const rawDur = Number(w?.duration)
    const endMs = Number(w?.endTime)
    const duration = Number.isFinite(rawDur) && rawDur > 0
      ? rawDur
      : (Number.isFinite(endMs) && endMs > ms ? endMs - ms : undefined)
    words.push({ ms: Math.round(ms), text, ...(duration ? { duration: Math.round(duration) } : {}) })
  }
  return words.sort((a, b) => a.ms - b.ms)
}

async function fetchNodeLyrics(node, encoded) {
  if (!encoded || !node?.rest) return null
  let data = null
  if (isNodeLink(node) && typeof node.rest.loadLyrics === 'function') {
    const response = await node.rest.loadLyrics(encoded).catch(() => null)
    data = response?.data || response
  } else {
    data = await requestNodePlugin(node, `/lyrics?track=${encodeURIComponent(encoded)}`).catch(() => null)
  }
  const rawLines = Array.isArray(data?.lines) ? data.lines : []
  const lines = rawLines.map(line => {
    const ms = Number(line.timestamp ?? line.time ?? line.startTime ?? line.ms)
    const text = String(line.line ?? line.text ?? '').replace(/<(\d+):(\d+(?:\.\d+)?)>/g, '').trim()
    const rawDur = Number(line.duration)
    const endMs = Number(line.endTime)
    const duration = Number.isFinite(rawDur) && rawDur > 0
      ? Math.round(rawDur)
      : (Number.isFinite(endMs) && endMs > ms ? Math.round(endMs - ms) : undefined)
    const words = normalizeWordTokens(line.words || line.syllables)
    return { ms, text, ...(duration ? { duration } : {}), ...(words.length ? { words } : {}) }
  })
    .filter(line => Number.isFinite(line.ms) && line.ms >= 0)
    .sort((a, b) => a.ms - b.ms)
  const plain = typeof data?.text === 'string' ? data.text : lines.map(line => line.text).join('\n')
  const source = typeof data?.source === 'string'
    ? data.source
    : (isNodeLink(node) && lines.some(line => line.words?.length) ? 'nodelink' : undefined)
  return lines.some(line => line.text) || plain ? { lines, plain, ...(source ? { source } : {}) } : null
}

function withTimeout(promise, ms) {
  let timer = null
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('lyrics node timeout')), ms)
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

async function fetchLavalinkLyrics(options) {
  const { node, fallbackNodes = [], encoded, lyricsPlugin } = options
  if (!lyricsPlugin || !encoded) return null

  const candidates = []
  if (node?.rest) candidates.push({ node, isPrimary: true })
  for (const fallback of fallbackNodes) {
    if (fallback?.rest) candidates.push({ node: fallback, isPrimary: false })
  }
  if (!candidates.length) return null

  const settled = await Promise.allSettled(
    candidates.map(async ({ node: target, isPrimary }) => ({
      isPrimary,
      data: await withTimeout(fetchNodeLyrics(target, encoded), 2500),
    }))
  )

  let best = null
  for (const entry of settled) {
    if (entry.status !== 'fulfilled' || !entry.value?.data) continue
    const { isPrimary, data } = entry.value
    const hasWords = Boolean(data.lines?.some(line => line.words?.length))
    const hasLines = Boolean(data.lines?.length)
    if (isPrimary && hasWords) return data
    if (hasWords && (!best || !best.hasWords)) {
      best = { data, hasWords, hasLines, isPrimary }
    } else if (hasLines && (!best || (!best.hasWords && !best.hasLines) || (isPrimary && !best.hasWords))) {
      best = { data, hasWords, hasLines, isPrimary }
    } else if (!best) {
      best = { data, hasWords, hasLines, isPrimary }
    }
  }

  return best?.data || null
}

function recordingKey(title, artist, options) {
  return JSON.stringify([title?.toLowerCase() || '', artist?.toLowerCase() || '',
    options.durationMs || 0, options.albumName || '', nodeId(options.node) || '', options.encoded || '', Boolean(options.lyricsPlugin)])
}

function cleanArtistName(artist) {
  return String(artist || '')
    .replace(/\s+-\s+Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\bOfficial$/i, '')
    .trim()
}

function cleanTitle(title, artist) {
  let clean = String(title || '')
    .replace(/\([^)]*(?:official|oficial|lyric(?:s)?|letra|audio|video|visualizer|en vivo|live|4k|hd|remaster(?:ed)?)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(?:official|oficial|lyric(?:s)?|letra|audio|video|visualizer|en vivo|live|4k|hd|remaster(?:ed)?)[^\]]*\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (artist && clean.toLowerCase().startsWith(`${artist.toLowerCase()} - `)) {
    clean = clean.slice(artist.length + 3).trim()
  }
  return clean
}

function extractTrackAndArtist(title, artist) {
  let normalizedArtist = cleanArtistName(artist)
  let track = cleanTitle(title, normalizedArtist)
  const splitMatch = track.match(/^(.{2,60}?)\s+[-–—|]\s+(.{2,100})$/)
  if (splitMatch && (!normalizedArtist || track.toLowerCase().includes(normalizedArtist.toLowerCase()))) {
    normalizedArtist = cleanArtistName(splitMatch[1])
    track = cleanTitle(splitMatch[2], normalizedArtist)
  }
  const withoutFeat = track.replace(/\s*(?:\(|\[)?(?:feat\.?|ft\.?|con)\s+[^)\]]+(?:\)|\])?/gi, '').trim()
  return { track, withoutFeat, artist: normalizedArtist }
}

function scoreSearchCandidate(item, durationSec, expectedTrack, expectedArtist) {
  const parsed = item?.syncedLyrics ? parseLrc(item.syncedLyrics) : []
  const hasSynced = parsed.length > 0
  const hasWordTiming = parsed.some(line => line.words?.length)
  const hasPlain = Boolean(item?.plainLyrics)
  if (!hasSynced && !hasPlain) return Number.NEGATIVE_INFINITY
  let score = hasSynced ? 1200 : 100
  if (hasWordTiming) score += 250
  const itemDur = Number(item?.duration)
  if (Number.isFinite(durationSec) && durationSec > 0 && Number.isFinite(itemDur) && itemDur > 0) {
    const diff = Math.abs(itemDur - durationSec)
    if (diff > 25) return Number.NEGATIVE_INFINITY
    if (diff <= 2) score += 280
    else if (diff <= 5) score += 140
    else score -= diff * 14
  }
  const candName = String(item?.trackName || item?.name || '').toLowerCase().trim()
  const expTrack = String(expectedTrack || '').toLowerCase().trim()
  if (candName && expTrack) {
    if (candName === expTrack) score += 180
    else if (candName.includes(expTrack) || expTrack.includes(candName)) score += 70
  }
  const candArtist = String(item?.artistName || '').toLowerCase().trim()
  const expArtist = String(expectedArtist || '').toLowerCase().trim()
  if (candArtist && expArtist) {
    if (candArtist === expArtist) score += 150
    else if (candArtist.includes(expArtist) || expArtist.includes(candArtist)) score += 65
  }
  if (item?.instrumental) score -= 500
  return score
}

const CACHE = new Map() // Recording signature → bounded provider result
const CACHE_TTL = 1000 * 60 * 30  // 30 min

function httpsGet(url, timeoutMs = 4000) {
  return requestJson(
    https,
    { ...require('node:url').urlToHttpOptions(new URL(url)), headers: { 'User-Agent': 'OBEY-Bot/1.0' } },
    { timeoutMs }
  )
}

// Parse LRC and Enhanced LRC (<mm:ss.xx> word timestamps + [offset:ms])
function parseInlineWords(body, offsetMs) {
  const tagRe = /<(\d+):(\d+(?:\.\d+)?)>/g
  if (!tagRe.test(body)) return { text: body.trim(), words: undefined }
  tagRe.lastIndex = 0
  const words = []
  let lastIndex = 0
  let pendingMs = null
  let match
  while ((match = tagRe.exec(body)) !== null) {
    if (pendingMs !== null) {
      const chunk = body.slice(lastIndex, match.index).replace(/\s+/g, ' ').trim()
      if (chunk) words.push({ ms: Math.max(0, pendingMs - offsetMs), text: chunk })
    }
    pendingMs = Math.round((Number(match[1]) * 60 + Number(match[2])) * 1000)
    lastIndex = match.index + match[0].length
  }
  if (pendingMs !== null) {
    const tail = body.slice(lastIndex).replace(/\s+/g, ' ').trim()
    if (tail) words.push({ ms: Math.max(0, pendingMs - offsetMs), text: tail })
  }
  for (let i = 0; i < words.length - 1; i++) {
    const gap = words[i + 1].ms - words[i].ms
    if (gap > 0 && gap < 8000) words[i].duration = gap
  }
  const cleanText = body.replace(tagRe, '').replace(/\s+/g, ' ').trim()
  return { text: cleanText, words: words.length ? words : undefined }
}

function parseLrc(lrc) {
  if (!lrc || typeof lrc !== 'string') return []
  let offsetMs = 0
  const offsetMatch = lrc.match(/\[offset:\s*([+-]?\d+)\s*\]/i)
  if (offsetMatch) {
    const parsedOffset = Number(offsetMatch[1])
    if (Number.isFinite(parsedOffset) && Math.abs(parsedOffset) <= 15000) offsetMs = parsedOffset
  }
  const lines = []
  for (const raw of lrc.split('\n')) {
    const timestamps = raw.match(/^(?:\[\d+:\d+(?:\.\d+)?\])+/)?.[0]
    if (!timestamps) continue
    const body = raw.slice(timestamps.length)
    const { text, words } = parseInlineWords(body, offsetMs)
    const stampMatches = [...timestamps.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    for (const match of stampMatches) {
      const ms = Math.max(0, Math.round((Number(match[1]) * 60 + Number(match[2])) * 1000) - offsetMs)
      lines.push({
        ms,
        text,
        ...(words && stampMatches.length === 1 ? { words } : {}),
      })
    }
  }
  return lines.sort((a, b) => a.ms - b.ms)
}

// Devuelve { lines: [{ms, text}], plain: 'raw text' } o null.
// Orden: plugin Lavalink (sincronizadas) → lrclib.net
async function lookupLyrics(title, artist, options) {
  if (!title) return null

  const cacheKey = recordingKey(title, artist, options)
  const cached = CACHE.get(cacheKey)
  if (cached && Date.now() - cached.fetchedAt < (cached.ttl || CACHE_TTL)) return cached.data

  let unavailable = false
  let result = await fetchLavalinkLyrics(options).catch(() => null)

  if (!result?.lines?.length) {
    const { track, withoutFeat, artist: normalizedArtist } = extractTrackAndArtist(title, artist)
    const duration = Number(options.durationMs) / 1000
    const tryGet = async (trackName, artistName) => {
      const q = new URLSearchParams({ track_name: trackName, artist_name: artistName })
      if (duration >= 1 && duration <= 3600) q.set('duration', String(duration))
      if (options.albumName) q.set('album_name', options.albumName)
      const data = await httpsGet(`https://lrclib.net/api/get?${q}`)
      const matches = !Number.isFinite(Number(data.duration)) || !duration || Math.abs(Number(data.duration) - duration) <= 5
      if (!matches) return null
      const lines = parseLrc(data.syncedLyrics)
      const plain = data.plainLyrics || null
      return lines.length ? { lines, plain } : plain ? { lines: [], plain } : null
    }

    const searchQueries = []
    if (track && normalizedArtist) {
      searchQueries.push(new URLSearchParams({ track_name: withoutFeat || track, artist_name: normalizedArtist }))
    }
    const qCombined = `${withoutFeat || track} ${normalizedArtist}`.trim()
    if (qCombined) searchQueries.push(new URLSearchParams({ q: qCombined }))

    const [getOutcome, ...searchOutcomes] = await Promise.allSettled([
      tryGet(track, normalizedArtist),
      ...searchQueries.map(params => httpsGet(`https://lrclib.net/api/search?${params}`)),
    ])

    if (getOutcome.status === 'fulfilled') {
      const lrclibGet = getOutcome.value
      if (lrclibGet?.lines?.length || (!result && lrclibGet)) {
        result = lrclibGet
        unavailable = false
      }
    } else if (!/^lyrics HTTP 404$/.test(getOutcome.reason?.message || '')) {
      unavailable = true
    }

    if (!result?.lines?.length) {
      let bestItem = null
      let bestScore = Number.NEGATIVE_INFINITY
      for (const outcome of searchOutcomes) {
        if (outcome.status !== 'fulfilled') {
          if (!/^lyrics HTTP 404$/.test(outcome.reason?.message || '')) unavailable = true
          continue
        }
        const items = outcome.value
        if (!Array.isArray(items) || items.length === 0) continue
        unavailable = false
        for (const item of items) {
          const sc = scoreSearchCandidate(item, duration, withoutFeat || track, normalizedArtist)
          if (sc > bestScore) {
            bestScore = sc
            bestItem = item
          }
        }
      }
      if (bestItem) {
        const lines = parseLrc(bestItem.syncedLyrics)
        const plain = bestItem.plainLyrics || null
        const candidate = lines.length ? { lines, plain, source: 'lrclib' } : plain ? { lines: [], plain, source: 'lrclib' } : null
        if (candidate?.lines?.length || (!result && candidate)) {
          result = candidate
          unavailable = false
        }
      }
    }
  }

  if (CACHE.size >= 256 && !CACHE.has(cacheKey)) CACHE.delete(CACHE.keys().next().value)
  CACHE.set(cacheKey, { data: result || null, status: result ? 'ready' : unavailable ? 'unavailable' : 'missing', ttl: unavailable && !result ? 10000 : CACHE_TTL, fetchedAt: Date.now() })
  return result || null
}

const pendingLookups = new Map()
async function fetchLyrics(title, artist, options = {}) {
  if (!title) return null
  const key = recordingKey(title, artist, options)
  if (!pendingLookups.has(key)) {
    const pending = lookupLyrics(title, artist, options).finally(() => pendingLookups.delete(key))
    pendingLookups.set(key, pending)
  }
  return pendingLookups.get(key)
}
async function fetchLyricsResult(title, artist, options = {}) {
  const data = await fetchLyrics(title, artist, options)
  const key = recordingKey(title, artist, options)
  return { data, status: data ? 'ready' : CACHE.get(key)?.status || 'missing' }
}

// Get the current line + context (prev, current, next) based on position
function getLyricContext(lines, positionMs) {
  if (!lines?.length) return null
  let idx = -1
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].ms <= positionMs) idx = i
    else break
  }
  return {
    prev:    idx > 0           ? lines[idx - 1] : null,
    current: lines[idx] || null,
    next:    idx < lines.length - 1 ? lines[idx + 1] : null,
    index:   idx,
    total:   lines.length,
  }
}

// Format lyrics for Discord embed — shows current line ±2 context lines
function formatLyricsEmbed(lines, positionMs) {
  if (!lines?.length) return null
  const { index } = getLyricContext(lines, positionMs) || { index: 0 }
  const start = Math.max(0, index - 2)
  const end   = Math.min(lines.length, index + 3)
  return lines.slice(start, end).map((l, i) => {
    const isActive = start + i === index
    return isActive ? `**› ${l.text}**` : `  ${l.text}`
  }).join('\n')
}

async function sharedLookup(title, artist, options) {
  const result = await fetchLyricsResult(title, artist, options)
  if (result.status === 'unavailable') throw new Error('provider_unavailable')
  return result.data
}

async function getCurrentLyrics(music, guildId, lookup = sharedLookup) {
  const state = music?.getState(guildId)
  const track = state?.currentTrack
  if (!track) return { status: 'idle', guildId }
  const info = track.info || track
  const identity = { guildId, sessionId: state.sessionId, playbackId: state.playbackId }
  const current = () => {
    const latest = music.getState(guildId)
    return latest?.currentTrack === track && latest.sessionId === identity.sessionId && latest.playbackId === identity.playbackId
  }
  if (info.isStream) return { ...identity, status: 'stream' }
  let result
  try { result = await lookup(info.title, info.author, music.getLyricsOptions?.(guildId) || { durationMs: info.length, albumName: info.albumName }) }
  catch { return current() ? { ...identity, status: 'unavailable' } : { guildId, status: 'track_changed' } }
  if (!current()) return { guildId, status: 'track_changed' }
  const lines = (Array.isArray(result?.lines) ? result.lines : [])
    .filter(line => Number.isFinite(line.ms) && line.ms >= 0 && typeof line.text === 'string')
    .map(line => ({
      ms: line.ms,
      text: line.text,
      ...(Number.isFinite(line.duration) && line.duration > 0 ? { duration: line.duration } : {}),
      ...(Array.isArray(line.words) && line.words.length ? { words: line.words } : {}),
    }))
    .sort((a, b) => a.ms - b.ms)
  const text = typeof result?.plain === 'string' && result.plain ? result.plain : lines.map(line => line.text).join('\n')
  if (!text) return { ...identity, status: 'missing' }
  const publicState = music.getPublicState(guildId)
  return { ...identity, status: 'ready', mode: lines.length ? 'synced' : 'plain',
    ...(result?.source ? { source: result.source } : {}), text, lines,
    title: info.title, author: info.author, elapsed: publicState.current?.elapsed || 0,
    updatedAt: publicState.updatedAt || Date.now(),
    paused: Boolean(publicState.paused), playbackRate: publicState.playbackRate, clockRunning: publicState.clockRunning, revision: publicState.revision }
}

module.exports = { fetchLyrics, fetchLyricsResult, getLyricContext, formatLyricsEmbed, parseLrc, requestJson, getCurrentLyrics }
