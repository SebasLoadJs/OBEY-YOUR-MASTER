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

test('native abort errors with numeric codes are classified as timeouts', async () => {
  const node = { name: 'aborted', rest: { fetch: async () => {
    throw new DOMException('The operation was aborted', 'AbortError')
  } } }
  const result = await searchCatalogNodes({}, [node], 'Discovery', undefined, { kind: 'albums', source: 'spotify' })
  assert.equal(result.statuses.albums, 'unavailable')
  assert.deepEqual(result.issues.albums, { source: 'spotify', reason: 'timeout' })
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

test('captured NodeLink album search keeps its real album identity', async () => {
  const fixture = require('./fixtures/music/providers.json').responses.find(x => x.query === 'spsearch:album:Discovery Daft Punk')
  const node = { name: 'captured', native: { isNodeLink: true }, rest: { resolve: async () => structuredClone(fixture.response) } }
  const result = await searchCatalogNodes({}, [node], 'Discovery Daft Punk', undefined, { kind: 'albums', source: 'spotify' })
  assert.equal(result.albums[0].title, 'Discovery')
  assert.equal(result.albums[0].uri, 'https://open.spotify.com/album/2noRn2Aes5aoNVsU6iWThc')
  assert.deepEqual(result.tracks, [])
})

test('captured Spotify and Apple Music tops work through the real NodeLink view', async () => {
  const { nodeView } = require('../handlers/music/node-view')
  for (const fixture of require('./fixtures/music/providers.json').responses.filter(x => /^https:/.test(x.query))) {
    const uri = fixture.query.replace('/artist/_/', '/artist/')
    const native = { identifier: 'captured', isNodeLink: true, rest: { loadTracks: async query => {
      assert.equal(query, fixture.query)
      return structuredClone(fixture.response)
    } } }
    const profile = await getArtist({ nodePool: { candidates: () => [nodeView(native)] } }, uri)
    assert.equal(profile.artist.uri, uri)
    assert.equal(profile.tracks.length, 3)
    assert.equal(profile.availability, undefined)
    assert.match(profile.artist.title, /ADÉLA|Adele/)
  }
})

test('Discord explains missing tops on a verified artist instead of reporting no search results', async () => {
  const { EventEmitter } = require('node:events'), { nodeView } = require('../handlers/music/node-view')
  const { openCatalogPicker } = require('../bot/modulos/musica/comandos/buscar')
  const fixture = require('./fixtures/music/providers.json').responses.find(x => x.query.startsWith('https://open.spotify.com/artist/'))
  for (const locale of ['es', 'en']) {
    const response = structuredClone(fixture.response); response.data.tracks = []
    const collector = new EventEmitter(), renders = []
    const native = { identifier: 'partial', isNodeLink: true, rest: { loadTracks: async () => response } }
    const client = { nodePool: { candidates: () => [nodeView(native)] } }
    await openCatalogPicker({ client, query: 'Adela', locale, guild: { id: 'guild' }, actor: { id: 'actor' }, results: { tracks: [], albums: [], artists: [{ title: 'ADÉLA', type: 'artist', uri: fixture.query }] }, edit: async payload => { renders.push(payload); return { createMessageComponentCollector: () => collector } } })
    await collector.listeners('collect')[0]({ customId: 'srch_pick', values: ['0'], user: { id: 'actor' }, deferUpdate: async () => {}, followUp: async () => {} })
    const embed = renders.at(-1).embeds[0].toJSON()
    assert.equal(embed.author.name, 'ADÉLA')
    assert.match(embed.description, locale === 'es' ? /proveedor.*canciones populares/i : /provider.*top tracks/i)
    assert.doesNotMatch(embed.description, /No hay pistas|No tracks found/i)
  }
})

test('web artist view explains a partial profile while keeping it distinct from an empty search', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
  const source = fs.readFileSync(path.join(__dirname, '../dashboard/views/pages/player.ejs'), 'utf8')
  const code = source.match(/function renderCatalog\(container, catalog, artist = null\) \{[\s\S]*?\n\}/)[0]
  const document = { getElementById: () => ({ style: {} }), querySelectorAll: () => [] }
  const render = vm.runInNewContext('let lastCatalog, activeResultKind = "all";\n' + code + '\nrenderCatalog', { document, resultItems: () => [] })
  const container = { innerHTML: '', appendChild: () => {} }
  render(container, { tracks: [], albums: [], artists: [], availability: 'top_tracks_unavailable' }, { title: 'ADÉLA' })
  assert.match(container.innerHTML, /proveedor.*canciones populares/i)
  assert.doesNotMatch(container.innerHTML, /Sin resultados para esta búsqueda/)
  render(container, { tracks: [], albums: [], artists: [] })
  assert.match(container.innerHTML, /Sin resultados para esta búsqueda/)
})
