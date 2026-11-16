const assert = require('node:assert/strict')
const test = require('node:test')
const { loadNodeConfig } = require('../services/music/nodes/config')

const nodes = [
  { identifier: 'Main Lavalink', host: '127.0.0.1', port: 2333, password: 'local-secret', secure: false },
  { identifier: 'Music Europa', host: 'music.example.org', port: 443, password: 'remote-secret', secure: true },
]
const emptyRegistry = () => JSON.stringify({ version: 1, nodes: [] })

test('config/nodes.json entries remain available beside the local environment node', () => {
  const loaded = loadNodeConfig({ env: {
    LAVALINK_PRIVATE_ENABLED: 'auto', LAVALINK_HOST: '127.0.0.1', LAVALINK_PASSWORD: 'local-secret',
  }, legacyNodes: nodes, readFile: emptyRegistry })
  assert.deepEqual(loaded.map(node => node.id), ['main-lavalink', 'music-europa'])
  assert.deepEqual(loaded.map(node => node.visibility), ['private', 'public'])
})

test('disabling local Lavalink retains configured remote nodes', () => {
  const loaded = loadNodeConfig({ env: { LAVALINK_PRIVATE_ENABLED: 'false' }, legacyNodes: nodes, readFile: emptyRegistry })
  assert.deepEqual(loaded.map(node => node.id), ['music-europa'])
})

test('project music registry loads when the optional local node lacks credentials', () => {
  const loaded = loadNodeConfig({
    env: { LAVALINK_PRIVATE_ENABLED: 'auto' },
    legacyNodes: [{ ...nodes[0], password: '' }],
  })
  assert.deepEqual(loaded.map(node => node.id), ['trinium-nl-com', 'trinium-nl-02-com', 'nazha', 'millohost'])
  assert.ok(loaded.every(node => node.visibility === 'public' && node.secure))
})

test('project registry replaces an older duplicate from config/nodes.json', () => {
  const loaded = loadNodeConfig({ env: { LAVALINK_PRIVATE_ENABLED: 'false' }, legacyNodes: [{
    identifier: 'Old Trinium', host: 'nodelink.triniumhost.com', port: 443,
    password: 'old-password', secure: true,
  }] })
  assert.equal(loaded.filter(node => node.url === 'nodelink.triniumhost.com:443').length, 1)
  assert.equal(loaded.find(node => node.id === 'trinium-nl-com').auth, 'free')
})
