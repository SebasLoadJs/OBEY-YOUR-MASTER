const { Types } = require('mongoose')
const { normalizePublicTrack } = require('./utils')
const { allowedMusicTrack } = require('./nodes/config')

const NAME = 'Tus Me gusta'
const AUTOMATIC_MESSAGE = 'Tus Me gusta es una lista automática y privada. Se actualiza con el corazón: marca o desmarca canciones para cambiarla.'

function exactPlaylistName(name) {
  const escaped = name.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&')
  return { $regex: new RegExp('^' + escaped + '$', 'i') }
}

function isLikedPlaylist(name) {
  return typeof name === 'string' && name.trim().replace(/\s+/g, ' ').toLowerCase() === NAME.toLowerCase()
}

async function getLikedPlaylist(userId) {
  const songs = await require('./likes').getLikedSongs(userId)
  return { name: NAME, userId, isPublic: false, automatic: true,
    tracks: songs.map(song => ({ ...song, duration: song.length || 0 })) }
}

function canonicalTrack(track) {
  const info = track.info || track
  const uri = track.uri || track.url || info.uri
  if (!uri) return null
  return {
    _id: track._id || new Types.ObjectId(), uri, url: uri,
    title: info.title || track.title || 'Sin título', author: info.author || 'Artista desconocido',
    duration: info.length || info.duration || 0, artworkUrl: info.artworkUrl || info.thumbnail || null,
    sourceName: info.sourceName || 'youtube', info: { ...info, uri },
  }
}

async function migratePlaylists(canonical, legacy) {
  let migrated = 0
  const rows = await legacy.find({}).lean()
  for (const row of rows) {
    let existing = await canonical.findOne({ userId: row.userId, name: row.name })
    if (!existing) {
      await canonical.create({ _id: row._id, userId: row.userId, name: row.name, isPublic: false, tracks: (row.tracks || []).map(canonicalTrack).filter(Boolean) })
      migrated++
      continue
    }
    const known = new Set(existing.tracks.map(track => track.uri))
    const additions = (row.tracks || []).map(canonicalTrack).filter(track => {
      if (!track || known.has(track.uri)) return false
      known.add(track.uri)
      return true
    })
    if (additions.length) { existing.tracks.push(...additions); await existing.save(); migrated++ }
  }
  const playlists = await canonical.find({})
  for (const playlist of playlists) {
    let changed = false
    for (const track of playlist.tracks) {
      if (!track._id) { track._id = new Types.ObjectId(); changed = true }
      if (!track.url) { track.url = track.uri; changed = true }
    }
    if (changed) await playlist.save()
  }
  return migrated
}

function safeURL(value, image = false) {
  try {
    const url = new URL(value)
    return (image ? url.protocol === 'https:' : ['http:', 'https:'].includes(url.protocol)) && !url.username && !url.password && url.href.length <= 2048 ? url.href : null
  } catch { return null }
}

function libraryTrack(track) {
  const raw = track?.info || track || {}
  const info = { ...track, ...raw, uri: raw.uri || track?.uri || track?.url, title: raw.title || track?.title, author: raw.author || track?.author,
    length: raw.length || track?.length || track?.duration || 0,
    artworkUrl: raw.artworkUrl || track?.artworkUrl || track?.artwork || null }
  const normalized = normalizePublicTrack({ info })
  const uri = safeURL(normalized.uri)
  const key = String(track?.trackId || uri || track?._id || '').slice(0, 8192)
  return { key, title: normalized.title.slice(0, 256), author: normalized.author.slice(0, 256), uri,
    artworkUrl: safeURL(normalized.artworkUrl, true), length: Number.isFinite(normalized.length) && normalized.length >= 0 ? normalized.length : 0,
    isStream: normalized.isStream, sourceName: normalized.sourceName.slice(0, 256),
    playCount: Number.isSafeInteger(track?.playCount) && track.playCount >= 0 ? track.playCount : 0,
    playable: !!uri && allowedMusicTrack({ ...track, info: { ...info, uri } }) }
}

function playlistSummary(playlist) {
  return { id: String(playlist._id), name: String(playlist.name || 'Playlist').slice(0, 256), automatic: false,
    trackCount: Array.isArray(playlist.tracks) ? playlist.tracks.length : 0 }
}

function librarySnapshot(userId, guildId, liked, playlists, recent, topTracks, topUsers) {
  return { userId, guildId, liked: liked.map(libraryTrack),
    playlists: [{ id: 'liked', name: NAME, automatic: true, trackCount: liked.length }, ...playlists.map(playlistSummary)],
    recent: recent.map(libraryTrack), top: { tracks: topTracks.map(libraryTrack),
      users: topUsers.map(user => ({ suffix: String(user.userId || '').slice(-4) || '—', playCount: Number.isSafeInteger(user.playCount) && user.playCount >= 0 ? user.playCount : 0 })) } }
}

module.exports = { exactPlaylistName, NAME, AUTOMATIC_MESSAGE, isLikedPlaylist, getLikedPlaylist, canonicalTrack, migratePlaylists, libraryTrack, playlistSummary, librarySnapshot }
