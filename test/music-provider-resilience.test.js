const assert = require('node:assert/strict')
const test = require('node:test')
const { getArtist } = require('../handlers/music/artists')
const { searchCatalogNodes } = require('../bot/modulos/musica/datos/catalogo')

const artistUri = 'https://open.spotify.com/artist/1111111111111111111111'
const artistInfo = { name: 'Adela' }
const artistPlugin = { type: 'artist', url: artistUri, author: 'Adela' }

test('verified artist identity remains visible if Top Tracks is missing', async () => {
  const client = { nodePool: { candidates: () => [{ name: 'metadata', rest: {
    resolve: async () => ({ loadType: 'playlist', data: {
      info: artistInfo, pluginInfo: artistPlugin, tracks: [],
    } }),
  } }] } }
  const profile = await getArtist(client, artistUri)
  assert.equal(profile.artist.uri, artistUri)
  assert.equal(profile.artist.title, 'Adela')
  assert.equal(profile.availability, 'top_tracks_unavailable')
  assert.deepEqual(profile.tracks, [])
})

test('real artist Top Tracks wins over a fast metadata-only node', async () => {
  const nodes = [
    { name: 'metadata', rest: { resolve: async () => ({ loadType: 'playlist', data: {
      info: artistInfo, pluginInfo: artistPlugin, tracks: [],
    } }) } },
    { name: 'top', rest: { resolve: async () => ({ loadType: 'playlist', data: {
      info: artistInfo, pluginInfo: artistPlugin, tracks: [
        { encoded: 'song', info: {
          title: 'Song', author: 'Adela', sourceName: 'spotify',
          uri: 'https://open.spotify.com/track/2222222222222222222222',
        } },
      ],
    } }) } },
  ]
  const profile = await getArtist({ nodePool: { candidates: () => nodes } }, artistUri)
  assert.equal(profile.tracks.length, 1)
  assert.equal(profile.availability, undefined)
  assert.equal(profile.tracks[0].info.title, 'Song')
})

test('explicit Spotify search failure yields a safe reason without leaking provider data', async () => {
  const client = { nyxlink: { search: async () => ({ loadType: 'error',
    tracks: [], detail: 'secret-token-must-not-leak' }) } }
  const result = await searchCatalogNodes(client, [{ name: 'public' }],
    'Hello', undefined, { kind: 'tracks', source: 'spotify' })
  assert.equal(result.statuses.tracks, 'unavailable')
  assert.deepEqual(result.issues.tracks, { source: 'spotify', reason: 'provider_unavailable' })
  assert.doesNotMatch(JSON.stringify(result.issues), /secret-token/)
})

test('metadata plugin failure differs from a valid empty album result', async () => {
  const node = { name: 'no-metadata', rest: { fetch: async () => {
    throw Error('node_plugin_unavailable')
  } } }
  const result = await searchCatalogNodes({}, [node], 'Discovery',
    undefined, { kind: 'albums', source: 'spotify' })
  assert.equal(result.statuses.albums, 'unavailable')
  assert.deepEqual(result.issues.albums, { source: 'spotify', reason: 'plugin_unavailable' })
})


test('NodeLink album root metadata remains visible without any loaded tracks', async () => {
  const uri = 'https://open.spotify.com/album/3333333333333333333333'
  const node = { name: 'nodelink-album', native: { isNodeLink: true },
    rest: { resolve: async query => {
      assert.equal(query, 'spsearch:album:Discovery')
      return { loadType: 'album', data: {
        info: { name: 'Discovery' },
        pluginInfo: { type: 'album', url: uri, totalTracks: 14 },
        tracks: [],
      } }
    } } }
  const result = await searchCatalogNodes({}, [node], 'Discovery', undefined,
    { kind: 'albums', source: 'spotify' })
  assert.equal(result.statuses.albums, 'ready')
  assert.equal(result.albums[0].uri, uri)
  assert.equal(result.albums[0].totalTracks, 14)
})

test('NodeLink artist root metadata stays a canonical artist, not a song', async () => {
  const node = { name: 'nodelink-artist', native: { isNodeLink: true },
    rest: { resolve: async query => {
      assert.equal(query, 'spsearch:artist:Adela')
      return { loadType: 'artist', data: {
        info: { name: 'Adela', uri: artistUri },
        pluginInfo: { type: 'artist', url: artistUri },
      } }
    } } }
  const result = await searchCatalogNodes({}, [node], 'Adela', undefined,
    { kind: 'artists', source: 'spotify' })
  assert.equal(result.statuses.artists, 'ready')
  assert.equal(result.artists[0].uri, artistUri)
  assert.deepEqual(result.tracks, [])
})
