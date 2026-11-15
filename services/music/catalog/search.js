const { normalizeArtist, normalizeAlbum } = require("../artists")
const { lookupWithTimeout } = require("../utils")
const { tracksFromResolve } = require("../utils")
const { viewTrack } = require("../tracks")
const { allowedMusicTrack, assertMusicQuery } = require("../nodes/config")
const { nodeId, isNodeLink, loadNodeTracks, requestNodePlugin } = require("../nodes")
const { rankMusicTracks, recordingArtist } = require("../recordings")

const { catalogFailure } = require("./errors")
const { catalogTelemetry } = require("./telemetry")

const catalogs = new WeakMap()
const SOURCES = { spotify: 'spsearch', applemusic: 'amsearch', ytmusic: 'ytmsearch', youtube: 'ytsearch', deezer: 'dzsearch', soundcloud: 'scsearch', qobuz: 'qbsearch' }
const AUTO_TRACK_SOURCES = ['spotify', 'ytmusic', 'youtube', 'applemusic']
const KINDS = ['tracks', 'albums', 'artists']
function searchOptions(query, { kind = 'all', source = 'auto' } = {}) {
  query = assertMusicQuery(query)
  source = source === 'all' ? 'auto' : source
  if (!['all', 'playlists', ...KINDS].includes(kind) || !['auto', ...Object.keys(SOURCES)].includes(source)) throw Object.assign(Error('invalid_search_options'), { code: 'invalid_search_options' })
  const prefix = query.match(/^(spsearch|amsearch|ytmsearch|ytsearch|dzsearch|scsearch|qbsearch):/i)
  if (prefix) {
    const selected = Object.keys(SOURCES).find(key => SOURCES[key] === prefix[1].toLowerCase())
    if (source !== 'auto' && source !== selected) throw Object.assign(Error('conflicting_search_source'), { code: 'invalid_search_options' })
    source = selected; query = query.slice(prefix[0].length).trim()
    if (!query) throw Object.assign(Error('invalid_query'), { code: 'invalid_search_options' })
  }
  return { query, kind, source }
}
async function collect(client, nodes, options, operation) {
  const deadline = Date.now() + 9500
  const result = { loadType: 'search', tracks: [], albums: [], artists: [], playlists: [], statuses: {}, sources: {}, issues: {}, query: options.query, source: options.source, kind: options.kind, playlistName: null }
  const kinds = options.kind === 'all' ? KINDS : [options.kind]
  await Promise.all(kinds.map(async kind => {
    const supported = kind === 'tracks' ? AUTO_TRACK_SOURCES : kind === 'playlists' ? [] : ['spotify', 'applemusic']
    const sources = options.source === 'auto' ? supported : Object.keys(SOURCES).includes(options.source) && (kind === 'tracks' || supported.includes(options.source)) ? [options.source] : []
    if (!sources.length) { result.statuses[kind] = 'unsupported'; result.issues[kind] = { source: options.source, reason: 'source_unsupported' }; operation.skip(kind, options.source, 'source_unsupported'); return }
    let successful = false, hadFailure = false, lastIssue = null
    for (const source of sources) {
      if (Date.now() >= deadline) { hadFailure = true; lastIssue = { source, reason: 'timeout' }; break }
      const sourceNodes = nodes.filter(node => client.nodePool?.sourceState?.(nodeId(node), source) !== 'unsupported')
      const candidates = kind === 'tracks' ? sourceNodes : sourceNodes.filter(node => isNodeLink(node) || client.nodePool?.pluginState?.(nodeId(node), 'lavasearch') !== 'unsupported')
      if (!candidates.length) {
        operation.skip(kind, source, sourceNodes.length ? 'plugin_unavailable' : 'source_unsupported')
        if (!hadFailure) lastIssue = { source, reason: sourceNodes.length ? 'plugin_unavailable' : 'source_unsupported' }
        hadFailure ||= sourceNodes.length > 0
        continue
      }
      const support = node => Number(client.nodePool?.sourceState?.(nodeId(node), source) === 'supported') +
        Number(kind !== 'tracks' && client.nodePool?.pluginState?.(nodeId(node), 'lavasearch') === 'supported')
      candidates.sort((a, b) => support(b) - support(a))
      let responded = false
      const round = new AbortController()
      const attempts = candidates.slice(0, 2).map(async node => {
        const id = nodeId(node)
        const finish = operation.attempt(kind, source, isNodeLink(node) ? 'nodelink' : (node.backend?.kind || node.native?.backend?.kind))
        const timeout = Math.max(1, Math.min(options.source === 'auto' ? 2000 : 3500, deadline - Date.now()))
        const signal = AbortSignal.any([round.signal, AbortSignal.timeout(timeout)])
        try {
          let rows
          if (kind === 'tracks') {
            const platform = source === 'ytmusic' ? 'youtubemusic' : source === 'youtube' ? 'youtube' : SOURCES[source]
            const response = await lookupWithTimeout(() => client.nyxlink.search({ query: options.query, source: platform, node: id, signal }), timeout, signal)
            if (response?.loadType === 'error') throw response.exception || response.data || Object.assign(Error('provider_unavailable'), { code: 'provider_unavailable' })
            if (!['track', 'search', 'playlist', 'empty'].includes(response?.loadType) || !Array.isArray(response?.tracks)) throw Error('invalid_catalog_response')
            rows = response.tracks.map(viewTrack).filter(allowedMusicTrack)
              .filter(track => !track.pluginInfo?.type || track.pluginInfo.type === 'track')
              .map(track => ({ ...track, _resolvedNode: id }))
          } else {
            const type = kind === 'artists' ? 'artist' : 'album'
            if (isNodeLink(node)) {
              const response = await lookupWithTimeout(() => loadNodeTracks(node, `${SOURCES[source]}:${type}:${options.query}`, { signal, timeoutMs: timeout }), timeout, signal)
              if (response?.loadType === 'error') throw response.data || Object.assign(Error('provider_unavailable'), { code: 'provider_unavailable' })
              if (!['track', 'search', 'playlist', 'artist', 'album', 'empty'].includes(response?.loadType) || response.loadType === 'search' && !Array.isArray(response.data)) throw Error('invalid_catalog_response')
              rows = tracksFromResolve(response)
              // NodeLink can return one artist/album entity with its own
              // metadata instead of a search-array. The root must pass the
              // same canonical URI/source normalization as ordinary results.
              if (response?.data && !Array.isArray(response.data) &&
                  ['artist', 'album', 'playlist'].includes(response.loadType)) {
                rows = [response.data, ...rows]
              }
            } else {
              if (!node.rest) throw Error('metadata_unavailable')
              const response = await lookupWithTimeout(() => requestNodePlugin(node, '/loadsearch', { params: { query: `${SOURCES[source]}:${options.query}`, types: type }, signal }), timeout, signal)
              if (!Array.isArray(response?.[kind])) throw Error('metadata_unavailable')
              rows = response[kind]
            }
            rows = rows.slice(0, 50).filter(allowedMusicTrack).map(kind === 'artists' ? normalizeArtist : normalizeAlbum).filter(Boolean)
          }
          rows = rows.filter(item => kind === 'tracks'
            ? (item.info?.sourceName === source || source === 'ytmusic' && ['youtube', 'youtubemusic'].includes(item.info?.sourceName) || source === 'youtube' && item.info?.sourceName === 'ytdlp')
            : item.sourceName === source)
          if (kind === 'tracks') rows = rankMusicTracks(rows, options.query).slice(0, 50)
          if (round.signal.aborted) throw Error('superseded_catalog_request')
          responded = true
          finish(rows.length ? 'ready' : 'empty')
          if (rows.length) return { rows }
        } catch (error) {
          finish(round.signal.aborted ? 'superseded' : catalogFailure(error))
          // A catalog failure does not change the health of an audio node.
          if (!round.signal.aborted) { hadFailure = true; lastIssue = { source, reason: catalogFailure(error) } }
        }
        throw Error('no_catalog_result')
      })
      const found = await Promise.any(attempts).catch(() => null)
      round.abort()
      successful ||= responded
      if (!found) continue
      if (kind === 'tracks') result.tracks = found.rows
      else {
        const rows = [...new Map(found.rows.map(row => [row.uri, row])).values()]
        if (kind === 'artists') {
          const name = recordingArtist(options.query)
          rows.sort((a, b) => Number(recordingArtist(b.title) === name) - Number(recordingArtist(a.title) === name))
        }
        result[kind] = rows.slice(0, 20)
      }
      if (!result[kind].length) continue
      result.statuses[kind] = 'ready'; result.sources[kind] = source; return
    }
    result.statuses[kind] = hadFailure ? 'unavailable' : successful ? 'empty' : 'unsupported'
    if (result.statuses[kind] !== 'empty' && lastIssue) result.issues[kind] = lastIssue
  }))
  operation.complete(result.statuses)
  return result
}
async function searchCatalogNodes(client, nodes, query, signal, context) {
  if (signal?.aborted) throw Error('Music lookup cancelled')
  const options = searchOptions(query, context)
  const score = node => Number(Boolean(client.nodePool?.supportsPlugin?.(nodeId(node), 'lavasrc'))) * 2 + Number(isNodeLink(node))
  nodes = nodes.slice().sort((a, b) => score(b) - score(a))
  let state = catalogs.get(client)
  if (!state) { state = { entries: new Map(), active: 0 }; catalogs.set(client, state) }
  const key = JSON.stringify([nodes.map(node => [nodeId(node), node.sessionId, node.backend?.kind || node.native?.backend?.kind, isNodeLink(node),
    client.nodePool?.pluginState?.(nodeId(node), 'lavasearch'), Object.keys(SOURCES).map(source => client.nodePool?.sourceState?.(nodeId(node), source))]), options])
  let entry = state.entries.get(key)
  if (entry && entry.expires <= Date.now()) { state.entries.delete(key); entry = null }
  const telemetry = catalogTelemetry(client)
  if (!entry) {
    if (state.active >= 4) throw Object.assign(Error('Hay varias búsquedas en curso.'), { code: 'music_search_busy' })
    if (state.entries.size >= 100) for (const [name, cached] of state.entries) if (cached.expires !== Infinity) { state.entries.delete(name); break }
    const operation = telemetry.start(context?.entryPoint)
    state.active++; entry = { expires: Infinity, operationId: operation.operationId }
    entry.promise = collect(client, nodes, options, operation).then(result => {
      entry.expires = Date.now() + (Object.values(result.statuses).includes('unavailable') ? 1000 : 20000)
      return result
    }, error => { state.entries.delete(key); throw error }).finally(() => state.active--)
    state.entries.set(key, entry)
  } else telemetry.cache(entry.operationId, context?.entryPoint, entry.expires === Infinity)
  return lookupWithTimeout(() => entry.promise, 10000, signal)
}
module.exports = { searchCatalogNodes, searchOptions }
