const assert = require('node:assert/strict')
const test = require('node:test')
const { EventEmitter } = require('node:events')
const { createNodePool } = require('../handlers/music/nodes')
const { searchCatalogNodes } = require('../bot/modulos/musica/datos/catalogo')

const album = { info: { name: 'Discovery' }, pluginInfo: { author: 'Daft Punk', url: 'https://music.apple.com/us/album/697194953' } }
function setup(t, infos) {
  const natives = infos.map((info, index) => ({ identifier: `node-${index}`, sessionId: 'session', connected: true, info, rest: { getInfo: async () => info } }))
  const manager = Object.assign(new EventEmitter(), { nodes: { nodes: new Map(natives.map(node => [node.identifier, node])) }, players: new Map() })
  const pool = createNodePool(natives.map(node => ({ id: node.identifier, enabled: true, visibility: 'public', priority: 10 })))
  pool.attach(manager); t.after(() => pool.dispose())
  return { pool, manager, natives, nodes: natives.map(native => ({ name: native.identifier, native, rest: { fetch: async () => ({ albums: [] }) } })) }
}
const info = (plugins = [], sourceManagers = ['applemusic']) => ({ sourceManagers, plugins: plugins.map(name => ({ name })) })

test('metadata chooses a capable node beyond the first two audio candidates', async t => {
  const { pool, nodes } = setup(t, [info(), info(['lyrics']), info(['lavasearch-plugin'])])
  nodes[2].rest.fetch = async () => ({ albums: [album] })
  const result = await searchCatalogNodes({ nodePool: pool }, nodes, 'Discovery', undefined, { kind: 'albums', source: 'applemusic' })
  assert.equal(result.statuses.albums, 'ready')
  assert.equal(result.albums[0].title, 'Discovery')
})

test('known missing Spotify source skips track search and reports unsupported', async t => {
  const { pool, nodes } = setup(t, [info([], ['youtube'])])
  let requests = 0
  const result = await searchCatalogNodes({ nodePool: pool, nyxlink: { search: async () => { requests++; return { loadType: 'empty', tracks: [] } } } }, nodes, 'Hello', undefined, { kind: 'tracks', source: 'spotify' })
  assert.equal(requests, 0)
  assert.equal(result.statuses.tracks, 'unsupported')
  assert.equal(result.issues.tracks.reason, 'source_unsupported')
})

test('new capabilities invalidate a cached metadata failure within the same session', async t => {
  const { pool, nodes, natives, manager } = setup(t, [info()])
  const client = { nodePool: pool }
  const first = await searchCatalogNodes(client, nodes, 'Discovery', undefined, { kind: 'albums', source: 'applemusic' })
  assert.equal(first.statuses.albums, 'unavailable')
  natives[0].info = info(['lavasearch-plugin']); manager.emit('nodeReady', natives[0])
  nodes[0].rest.fetch = async () => ({ albums: [album] })
  const second = await searchCatalogNodes(client, nodes, 'Discovery', undefined, { kind: 'albums', source: 'applemusic' })
  assert.equal(second.statuses.albums, 'ready')
})

test('one empty node cannot hide another provider quota failure', async () => {
  const nodes = [{ name: 'empty', rest: { fetch: async () => ({ albums: [] }) } }, { name: 'failed', rest: { fetch: async () => { throw Object.assign(Error('private credential'), { statusCode: 429 }) } } }]
  const result = await searchCatalogNodes({}, nodes, 'Discovery', undefined, { kind: 'albums', source: 'applemusic' })
  assert.equal(result.statuses.albums, 'unavailable')
  assert.deepEqual(result.issues.albums, { source: 'applemusic', reason: 'rate_limited' })
  assert.doesNotMatch(JSON.stringify(result), /private credential/)
})

test('native load errors retain structured authentication failures', async () => {
  const result = await searchCatalogNodes({ nyxlink: { search: async () => ({ loadType: 'error', exception: { statusCode: 401, message: 'private credential' }, tracks: [] }) } }, [{ name: 'node' }], 'Hello', undefined, { kind: 'tracks', source: 'spotify' })
  assert.equal(result.issues.tracks.reason, 'provider_auth')
  assert.doesNotMatch(JSON.stringify(result), /private credential/)
})

test('automatic fallback keeps a provider error when later platforms are unsupported', async t => {
  const { pool, nodes } = setup(t, [info([], ['spotify'])])
  const result = await searchCatalogNodes({ nodePool: pool, nyxlink: { search: async () => { throw Object.assign(Error('private credential'), { statusCode: 429 }) } } }, nodes, 'Hello', undefined, { kind: 'tracks', source: 'auto' })
  assert.equal(result.statuses.tracks, 'unavailable')
  assert.deepEqual(result.issues.tracks, { source: 'spotify', reason: 'rate_limited' })
})

test('null track responses are unavailable rather than valid empty results', async () => {
  const result = await searchCatalogNodes({ nyxlink: { search: async () => null } }, [{ name: 'node' }], 'Hello', undefined, { kind: 'tracks', source: 'spotify' })
  assert.equal(result.statuses.tracks, 'unavailable')
  assert.equal(result.issues.tracks.reason, 'search_failed')
})

test('late capability requests cannot populate a new backend session', async t => {
  let finishOld
  const { pool, manager, natives } = setup(t, [undefined])
  const native = natives[0]
  native.rest.getInfo = () => new Promise(resolve => { finishOld = resolve })
  manager.emit('nodeReady', native)
  native.sessionId = 'new'
  native.rest.getInfo = async () => null
  manager.emit('nodeReady', native)
  finishOld(info(['lavasearch-plugin']))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(pool.pluginState(native.identifier, 'lavasearch'), 'unknown')
})

test('already cached node information expires when its session or node instance changes', t => {
  const { pool, manager, natives } = setup(t, [info(['lavasearch-plugin'])])
  const native = natives[0]
  assert.equal(pool.pluginState(native.identifier, 'lavasearch'), 'supported')
  native.sessionId = 'new'
  assert.equal(pool.pluginState(native.identifier, 'lavasearch'), 'unknown')
  native.sessionId = 'session'
  manager.nodes.nodes.set(native.identifier, { ...native })
  assert.equal(pool.pluginState(native.identifier, 'lavasearch'), 'unknown')
})

test('a superseded info request cannot overwrite a fresh inspection of a resumed session', async t => {
  let finishOld
  const { pool, manager, natives } = setup(t, [undefined])
  const native = natives[0]
  native.rest.getInfo = () => new Promise(resolve => { finishOld = resolve })
  manager.emit('nodeReady', native)
  native.info = info(['lavasearch-plugin'])
  manager.emit('nodeReady', native)
  finishOld(info())
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(pool.pluginState(native.identifier, 'lavasearch'), 'supported')
})

test('unknown source information remains probeable and YouTube aliases share source support', t => {
  const { pool, natives } = setup(t, [info([], ['youtube']), undefined])
  assert.equal(pool.sourceState(natives[0].identifier, 'ytmusic'), 'supported')
  assert.equal(pool.sourceState(natives[0].identifier, 'spotify'), 'unsupported')
  assert.equal(pool.sourceState(natives[1].identifier, 'spotify'), 'unknown')
})
