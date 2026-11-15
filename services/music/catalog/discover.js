const { normalizePublicTrack } = require('../utils')

const DISCOVER_CACHE = new Map()
const GENRE_CACHE = { data: null, expiresAt: 0 }
const DISCOVER_TTL_MS = 1000 * 60 * 10
const GENRE_TTL_MS = 1000 * 60 * 60

async function fetchJson(url, timeoutMs = 4500) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'OBEY-Bot/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

function normalizeDeezerTrack(item, extraAlbum = null) {
  if (!item?.id || !item?.title) return null
  const artworkUrl =
    item.album?.cover_big ||
    item.album?.cover_xl ||
    item.album?.cover_medium ||
    extraAlbum?.cover_big ||
    extraAlbum?.cover_medium ||
    null
  const uri = item.link || `https://www.deezer.com/track/${item.id}`
  return normalizePublicTrack({
    info: {
      title: item.title_short || item.title,
      author: item.artist?.name || 'Artista desconocido',
      uri,
      artworkUrl,
      length: Number(item.duration || 0) * 1000,
      identifier: String(item.id),
      sourceName: 'deezer',
      albumName: item.album?.title || extraAlbum?.title || null,
      isStream: false,
      isSeekable: true,
    },
    pluginInfo: {
      albumUrl: item.album?.id ? `https://www.deezer.com/album/${item.album.id}` : extraAlbum?.link || null,
      artistUrl: item.artist?.id ? `https://www.deezer.com/artist/${item.artist.id}` : null,
    },
  })
}

function normalizeDeezerAlbum(item) {
  if (!item?.id || !item?.title) return null
  return {
    type: 'album',
    title: String(item.title),
    author: String(item.artist?.name || 'Varios artistas'),
    uri: item.link || `https://www.deezer.com/album/${item.id}`,
    artworkUrl: item.cover_big || item.cover_xl || item.cover_medium || null,
    sourceName: 'deezer',
    totalTracks: Number.isInteger(item.nb_tracks) && item.nb_tracks > 0 ? item.nb_tracks : undefined,
    releaseDate: typeof item.release_date === 'string' ? item.release_date : null,
  }
}

function normalizeDeezerArtist(item) {
  if (!item?.id || !item?.name) return null
  return {
    type: 'artist',
    title: String(item.name),
    author: String(item.name),
    uri: item.link || `https://www.deezer.com/artist/${item.id}`,
    identifier: String(item.id),
    artworkUrl: item.picture_big || item.picture_xl || item.picture_medium || null,
    sourceName: 'deezer',
  }
}

async function fetchGenres() {
  if (GENRE_CACHE.data && GENRE_CACHE.expiresAt > Date.now()) return GENRE_CACHE.data
  try {
    const payload = await fetchJson('https://api.deezer.com/genre')
    const rows = Array.isArray(payload?.data) ? payload.data : []
    const genres = rows
      .filter(g => g && Number(g.id) > 0 && typeof g.name === 'string')
      .slice(0, 12)
      .map(g => ({
        id: String(g.id),
        name: g.name,
        artworkUrl: g.picture_medium || g.picture_big || g.picture || null,
      }))
    GENRE_CACHE.data = genres
    GENRE_CACHE.expiresAt = Date.now() + GENRE_TTL_MS
    return genres
  } catch {
    return GENRE_CACHE.data || []
  }
}

async function fetchChart(genreId = '0') {
  const safeId = /^\d{1,6}$/.test(String(genreId || '')) ? String(genreId) : '0'
  const cached = DISCOVER_CACHE.get(safeId)
  if (cached && cached.expiresAt > Date.now()) return cached.data

  const [chartRes, genres] = await Promise.all([
    fetchJson(`https://api.deezer.com/chart/${safeId}?limit=15`).catch(() => null),
    fetchGenres(),
  ])

  let chart = chartRes
  if (safeId !== '0' && (!chart?.tracks?.data?.length && !chart?.albums?.data?.length)) {
    chart = await fetchJson(`https://api.deezer.com/editorial/${safeId}/charts?limit=15`).catch(() => null)
  }

  const tracks = (chart?.tracks?.data || []).map(item => normalizeDeezerTrack(item)).filter(Boolean)
  const albums = (chart?.albums?.data || []).map(normalizeDeezerAlbum).filter(Boolean)
  const artists = (chart?.artists?.data || []).map(normalizeDeezerArtist).filter(Boolean)

  const data = { genreId: safeId, tracks, albums, artists, genres }
  if (tracks.length || albums.length || artists.length) {
    if (DISCOVER_CACHE.size >= 32) DISCOVER_CACHE.delete(DISCOVER_CACHE.keys().next().value)
    DISCOVER_CACHE.set(safeId, { data, expiresAt: Date.now() + DISCOVER_TTL_MS })
  }
  return data
}

async function fetchDeezerCollection(uri) {
  const match = String(uri || '').match(/^https?:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}\/)?(album|playlist)\/(\d+)/i)
  if (!match) return null
  const [, kind, id] = match
  const data = await fetchJson(`https://api.deezer.com/${kind}/${id}`)
  const rawTracks = Array.isArray(data?.tracks?.data) ? data.tracks.data : []
  const tracks = rawTracks.map(item => normalizeDeezerTrack(item, kind === 'album' ? data : null)).filter(Boolean)
  if (!tracks.length) return null
  return { title: String(data?.title || 'Colección'), tracks }
}

async function fetchDeezerArtist(uri) {
  const match = String(uri || '').match(/^https?:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}\/)?artist\/(\d+)/i)
  if (!match) return null
  const id = match[1]
  const [artistData, topData, albumsData] = await Promise.all([
    fetchJson(`https://api.deezer.com/artist/${id}`),
    fetchJson(`https://api.deezer.com/artist/${id}/top?limit=25`).catch(() => null),
    fetchJson(`https://api.deezer.com/artist/${id}/albums?limit=12`).catch(() => null),
  ])
  const artist = normalizeDeezerArtist(artistData)
  if (!artist) return null
  const tracks = (topData?.data || []).map(item => normalizeDeezerTrack(item)).filter(Boolean)
  const albums = (albumsData?.data || [])
    .map(item => normalizeDeezerAlbum({ ...item, artist: { name: artist.title } }))
    .filter(Boolean)
  return {
    artist,
    tracks,
    albums,
    ranking: 'provider-top',
    totalTracks: tracks.length,
  }
}

module.exports = { fetchChart, fetchDeezerCollection, fetchDeezerArtist }
