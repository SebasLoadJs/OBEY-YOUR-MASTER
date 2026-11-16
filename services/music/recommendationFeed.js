const { allowedMusicTrack } = require('./nodes/config')

function trackInfo(track) { return track?.info || track || {} }
function playable(tracks) {
  return (tracks || []).filter(track => track && allowedMusicTrack(track) && !trackInfo(track).isStream)
}
function recordingKey(track) {
  const info = trackInfo(track)
  return `${String(info.title || '').trim().toLowerCase()}|${String(info.author || '').trim().toLowerCase()}`
}
function chooseSeeds(tracks, limit = 4) {
  const artists = new Set(), seeds = []
  for (const track of playable(tracks)) {
    const artist = String(trackInfo(track).author || '').trim().toLowerCase()
    if (!artist || artists.has(artist)) continue
    artists.add(artist)
    seeds.push(track)
    if (seeds.length === limit) break
  }
  return seeds
}
function mergeRecommendations(pools, knownTracks, limit = 10) {
  const known = new Set(playable(knownTracks).map(recordingKey))
  const seenUris = new Set(), tracks = []
  for (let index = 0; index < 20 && tracks.length < limit; index++) {
    for (const pool of pools) {
      const track = pool[index], info = trackInfo(track)
      const key = recordingKey(track)
      if (!track || !info.uri || !info.title || !allowedMusicTrack(track) || known.has(key) || seenUris.has(info.uri)) continue
      known.add(key)
      seenUris.add(info.uri)
      tracks.push(track)
      if (tracks.length === limit) break
    }
  }
  return tracks
}

module.exports = { chooseSeeds, mergeRecommendations }
