const { tracksFromResolve } = require('./utils')
const { allowedMusicTrack } = require('./nodes/config')
const { nodeId, isNodeLink, loadNodeTracks } = require('./nodes')
const { lookupWithTimeout } = require('./utils')
const { catalogFailure } = require('./catalog/errors')

function catalogUri(value, kind) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    if (url.hostname === 'open.spotify.com' && new RegExp(`^/${kind}/[A-Za-z0-9]{22}$`).test(url.pathname)) return url.origin + url.pathname
    const apple = url.pathname.match(new RegExp(`^/([a-z]{2})/${kind}/(?:[^/]+/)?(\\d+)$`))
    if (url.hostname === 'music.apple.com' && apple) return `${url.origin}/${apple[1]}/${kind}/${apple[2]}`
    const deezer = url.pathname.match(new RegExp(`^(?:/[a-z]{2})?/${kind}/(\\d+)$`))
    if ((url.hostname === 'www.deezer.com' || url.hostname === 'deezer.com') && deezer) return `https://www.deezer.com/${kind}/${deezer[1]}`
  } catch {}
  return null
}
const artistUri = value => catalogUri(value, 'artist')
function image(value) { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null } catch { return null } }
function normalizeArtist(item) {
  const info = item?.info || item || {}, plugin = item?.pluginInfo || {}
  const uri = artistUri(plugin.url || info.uri), title = String(plugin.author || info.title || info.name || '').trim()
  if (!uri || !title) return null
  return { type: 'artist', title, author: title, uri, identifier: uri.split('/').at(-1),
    sourceName: uri.includes('open.spotify.com') ? 'spotify' : uri.includes('deezer.com') ? 'deezer' : 'applemusic', artworkUrl: image(plugin.artworkUrl || info.artworkUrl) }
}
function normalizeAlbum(item) {
  const info = item?.info || item || {}, plugin = item?.pluginInfo || {}
  const uri = catalogUri(plugin.url || info.uri, 'album'), title = String(info.title || info.name || '').trim()
  if (!uri || !title) return null
  const count = Number(plugin.totalTracks ?? plugin.trackCount ?? info.totalTracks)
  return { type: 'album', title, author: String(plugin.author || info.author || '').trim(), uri,
    sourceName: uri.includes('open.spotify.com') ? 'spotify' : uri.includes('deezer.com') ? 'deezer' : 'applemusic', artworkUrl: image(plugin.artworkUrl || info.artworkUrl),
    ...(Number.isInteger(count) && count > 0 ? { totalTracks: count } : {}) }
}
function albumsFromTracks(tracks) {
  const albums = new Map()
  for (const track of tracks) {
    const info = track.info || track, plugin = track.pluginInfo || {}, uri = catalogUri(plugin.albumUrl, 'album')
    if (!uri) continue
    if (!albums.has(uri)) albums.set(uri, { type: 'album', title: plugin.albumName || '', author: info.author, uri,
      artworkUrl: image(plugin.albumArtUrl || info.artworkUrl), sourceName: uri.includes('open.spotify.com') ? 'spotify' : 'applemusic' })
  }
  return [...albums.values()]
}
const caches = new WeakMap()
async function getArtist(client, value, { guildId, signal } = {}) {
  const uri = artistUri(value)
  if (!uri) throw Object.assign(Error('Artista inválido.'), { code: 'invalid_artist' })
  if (signal?.aborted) throw Object.assign(Error('Búsqueda cancelada.'), { code: 'artist_cancelled' })
  let cache = caches.get(client)
  if (!cache) { cache = new Map(); caches.set(client, cache) }
  const cached = cache.get(uri)
  if (cached && cached.expires > Date.now()) return cached.value
  if (uri.includes('deezer.com/artist/')) {
    const profile = await require('./catalog/discover').fetchDeezerArtist(uri).catch(() => null)
    if (!profile) throw Object.assign(Error('No se pudieron cargar las canciones populares del artista.'), { code: 'artist_unavailable', reason: 'provider_unavailable' })
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(uri, { expires: Date.now() + 60000, value: profile })
    return profile
  }
  const candidates = client.nodePool?.candidates(guildId) || [client.music?.getNode?.(guildId)].filter(Boolean)
  const score = node => Number(Boolean(client.nodePool?.supportsPlugin?.(nodeId(node), 'lavasrc'))) * 2 + Number(Boolean(client.nodePool?.supportsPlugin?.(nodeId(node), 'lavasearch')))
  const nodes = candidates.slice().sort((a, b) => score(b) - score(a))
  if (!nodes.length) throw Object.assign(Error('No hay nodos disponibles.'), { code: 'artist_unavailable' })
  // Preserve a verified artist's identity if its provider omits Top Tracks.
  // Prefer a complete response from another node over metadata-only results.
  const partialProfiles = []
  const failureReasons = []
  const resolve = async node => {
    try {
    const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(5500)]) : AbortSignal.timeout(5500)
    const result = await lookupWithTimeout(() => loadNodeTracks(node, uri, { signal: requestSignal }), 5500, signal)
    const plugin = result?.data?.pluginInfo || {}, name = String(result?.data?.info?.name || '')
    const nativeTop = isNodeLink(node) && /(?:'s|’s)?\s+Top Tracks$/i.test(name)
    if (result?.loadType !== 'playlist' || plugin.type !== 'artist' && !nativeTop) throw Error('artist_unavailable')
    const artist = normalizeArtist({ info: { title: plugin.author || name.replace(/(?:'s|’s)?\s+Top Tracks$/i, ''), uri }, pluginInfo: plugin })
    if (!artist || artist.uri !== uri) throw Error('artist_unavailable')
    const tracks = tracksFromResolve(result).filter(allowedMusicTrack).slice(0, 50).map(track => ({ ...track, _resolvedNode: nodeId(node) }))
    if (!tracks.length) {
      partialProfiles.push([{ artist, tracks: [], albums: [], ranking: 'provider-top',
        totalTracks: 0, availability: 'top_tracks_unavailable' }, node])
      throw Error('artist_no_top_tracks')
    }
    return [{ artist, tracks, albums: albumsFromTracks(tracks).slice(0, 5), ranking: 'provider-top', totalTracks: tracks.length }, node]
    } catch (error) {
      failureReasons.push(catalogFailure(error))
      throw error
    }
  }
  try {
    const [profile, node] = await Promise.any(nodes.slice(0, 3).map(resolve)).catch(error => {
      if (signal?.aborted || !partialProfiles.length) throw error
      return partialProfiles[0]
    })
    profile.albums = (await Promise.all(profile.albums.map(async album => {
      if (album.title) return album
      try {
        const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(1500)]) : AbortSignal.timeout(1500)
        const data = await lookupWithTimeout(() => loadNodeTracks(node, album.uri, { signal: requestSignal }), 1500, signal)
        const plugin = data?.data?.pluginInfo || {}, title = data?.data?.info?.name
        if (data?.loadType !== 'playlist' || !title || plugin.url && plugin.url !== album.uri) return null
        return { ...album, title, author: plugin.author || album.author, artworkUrl: image(plugin.artworkUrl) || album.artworkUrl,
          totalTracks: Number.isInteger(plugin.totalTracks) ? plugin.totalTracks : data.data.tracks?.length }
      } catch { return null }
    }))).filter(Boolean)
    if (signal?.aborted) throw Error('artist_cancelled')
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(uri, { expires: Date.now() + (profile.availability ? 10000 : 60000), value: profile })
    return profile
  } catch {
    const reason = signal?.aborted ? 'timeout'
      : ['rate_limited', 'provider_auth', 'timeout', 'plugin_unavailable', 'provider_unavailable']
        .find(value => failureReasons.includes(value)) || 'search_failed'
    throw Object.assign(Error('No se pudieron cargar las canciones populares del artista. Vuelve a intentarlo.'),
      { code: signal?.aborted ? 'artist_cancelled' : 'artist_unavailable', reason })
  }
}
module.exports = { artistUri, normalizeArtist, normalizeAlbum, albumsFromTracks, getArtist }
