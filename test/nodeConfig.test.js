const assert = require('node:assert/strict')
const test = require('node:test')
const { loadNodeConfig } = require('../services/music/nodes/config')

const nodes = [
  { identifier: 'Main Lavalink', host: '127.0.0.1', port: 2333, password: 'local-secret', secure: false },
  { identifier: 'Music Europa', host: 'music.example.org', port: 443, password: 'remote-secret', secure: true },
]

test('config/nodes.json entries remain available beside the local environment node', () => {
  const loaded = loadNodeConfig({ env: {
    LAVALINK_PRIVATE_ENABLED: 'auto', LAVALINK_HOST: '127.0.0.1', LAVALINK_PASSWORD: 'local-secret',
  }, legacyNodes: nodes })
  assert.deepEqual(loaded.map(node => node.id), ['main-lavalink', 'music-europa'])
  assert.deepEqual(loaded.map(node => node.visibility), ['private', 'public'])
})

test('disabling local Lavalink retains configured remote nodes', () => {
  const loaded = loadNodeConfig({ env: { LAVALINK_PRIVATE_ENABLED: 'false' }, legacyNodes: nodes })
  assert.deepEqual(loaded.map(node => node.id), ['music-europa'])
})
