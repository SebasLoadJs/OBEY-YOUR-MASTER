const assert = require('node:assert/strict')
const test = require('node:test')
const { EventEmitter } = require('node:events')
const { createNodePool } = require('../handlers/music/nodes')
const { searchCatalogNodes } = require('../bot/modulos/musica/datos/catalogo')

function poolWithInfo(info) {
  const pool = createNodePool([{ id: 'java', enabled: true, visibility: 'public', priority: 10 }])
  const manager = new EventEmitter()
  manager.nodes = { nodes: new Map([['java', {
    identifier: 'java', connected: true, sessionId: 'session',
    info, rest: { getInfo: async () => info },
  }]]) }
  pool.attach(manager)
  return pool
}

test('capability inspection distinguishes unavailable information from a verified absent plugin', () => {
  const known = poolWithInfo({ sourceManagers: ['youtube'], plugins: [{ name: 'lavasrc-plugin' }] })
  assert.equal(known.pluginState('java', 'lavasrc'), 'supported')
  assert.equal(known.pluginState('java', 'lavasearch'), 'unsupported')
  assert.equal(known.supportsPlugin('java', 'lavasearch'), false)
  known.dispose()
  const unknown = poolWithInfo({ sourceManagers: ['youtube'] })
  assert.equal(unknown.pluginState('java', 'lavasearch'), 'unknown')
  unknown.dispose()
})

test('album lookup skips verified LavaSearch absence without issuing a node request', async () => {
  let requests = 0
  const client = { nodePool: { pluginState: () => 'unsupported' } }
  const node = { name: 'java', rest: { fetch: async () => { requests++; throw Error('unexpected request') } } }
  const result = await searchCatalogNodes(client, [node], 'Discovery', undefined,
    { kind: 'albums', source: 'spotify' })
  assert.equal(requests, 0)
  assert.equal(result.statuses.albums, 'unavailable')
  assert.equal(result.issues.albums.reason, 'plugin_unavailable')
})

test('unknown node capability is still probed, keeping compatible unindexed nodes usable', async () => {
  let requests = 0
  const client = { nodePool: { pluginState: () => 'unknown' } }
  const node = { name: 'java', rest: { fetch: async () => {
    requests++
    return { albums: [{ info: { name: 'Discovery' }, pluginInfo: {
      url: 'https://open.spotify.com/album/1111111111111111111111', author: 'Daft Punk',
    } }] }
  } } }
  const result = await searchCatalogNodes(client, [node], 'Discovery', undefined,
    { kind: 'albums', source: 'spotify' })
  assert.equal(requests, 1)
  assert.equal(result.statuses.albums, 'ready')
  assert.equal(result.albums.length, 1)
})
