const test = require('node:test')
const assert = require('node:assert/strict')
const { loadConfig, getPublicFeatures } = require('../config')

test('config/index.js loads config.json, nodes.json, billing.json and topgg.json cleanly', () => {
  const loaded = loadConfig({})

  assert.equal(loaded.config.prefix, '!')
  assert.ok(Array.isArray(loaded.nodes))
  assert.ok(loaded.nodes.length >= 1)
  assert.equal(loaded.nodes[0].identifier, 'Main Lavalink')
  assert.deepEqual(loaded.config.clientsettings.nodes, loaded.nodes)

  assert.equal(loaded.billing.enabled, false)
  assert.equal(loaded.billing.showOnWeb, false)
  assert.equal(loaded.topgg.enabled, false)
  assert.equal(loaded.topgg.showOnWeb, false)
  assert.equal(loaded.topgg.showInBot, false)
})

test('config/index.js applies environment overrides without mutating JSON files', () => {
  const loaded = loadConfig({
    DISCORD_TOKEN: 'test-token',
    MONGO_URL: 'mongodb://localhost/obey',
    LAVALINK_HOST: 'lavalink.internal',
    LAVALINK_PORT: '2444',
    LAVALINK_PASSWORD: 'secret-node-password',
    LAVALINK_DEFAULT_NODE: 'Main Lavalink',
  })

  assert.equal(loaded.config.token, 'test-token')
  assert.equal(loaded.config.mongourl, 'mongodb://localhost/obey')
  assert.equal(loaded.nodes[0].host, 'lavalink.internal')
  assert.equal(loaded.nodes[0].port, 2444)
  assert.equal(loaded.nodes[0].password, 'secret-node-password')
  assert.equal(loaded.defaultNodeId, 'Main Lavalink')
})

test('getPublicFeatures hides voteUrl when topgg is disabled on web and bot', () => {
  const features = getPublicFeatures(loadConfig({}))
  assert.deepEqual(features, {
    billing: {
      enabled: false,
      showOnWeb: false,
      defaultTier: 'free',
    },
    topgg: {
      enabled: false,
      showOnWeb: false,
      showInBot: false,
      voteUrl: '',
    },
  })
})
