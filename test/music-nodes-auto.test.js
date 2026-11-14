const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')

const { NodeState } = require('nyxlink')
const { loadNodeConfig } = require('../services/music/nodes/config')
const { initializeNodes } = require('../services/music/nodes/runtime')

function writeTempRegistry(nodes) {
  const file = path.join(os.tmpdir(), `obey-nodes-auto-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
  fs.writeFileSync(file, JSON.stringify({ version: 1, nodes }))
  return file
}

const PUBLIC_NODE = {
  id: 'public-demo',
  label: 'Public Demo',
  host: 'public.example.com',
  port: 443,
  password: 'public-password',
  secure: true,
  visibility: 'public',
  enabled: true,
  priority: 10,
}

test('loadNodeConfig supports auto mode alongside public nodes without crashing on missing private password', () => {
  const registryFile = writeTempRegistry([PUBLIC_NODE])
  try {
    const withCreds = loadNodeConfig({
      env: {
        LAVALINK_PRIVATE_ENABLED: 'auto',
        LAVALINK_HOST: '127.0.0.1',
        LAVALINK_PORT: '2333',
        LAVALINK_PASSWORD: 'local-secret-password',
        LAVALINK_NODES_FILE: registryFile,
      },
    })
    assert.deepEqual(withCreds.map(n => n.id), ['private-primary', 'public-demo'])
    assert.equal(withCreds[0].visibility, 'private')
    assert.equal(withCreds[0].priority, 0)

    const withoutPrivatePass = loadNodeConfig({
      env: {
        LAVALINK_PRIVATE_ENABLED: 'auto',
        LAVALINK_HOST: '127.0.0.1',
        LAVALINK_PORT: '2333',
        LAVALINK_PASSWORD: '',
        LAVALINK_NODES_FILE: registryFile,
      },
    })
    assert.deepEqual(withoutPrivatePass.map(n => n.id), ['public-demo'])

    assert.throws(() => loadNodeConfig({ env: { LAVALINK_PRIVATE_ENABLED: 'invalid' } }), /invalid_private_node_setting/)
  } finally {
    fs.rmSync(registryFile, { force: true })
  }
})

test('initializeNodes in auto mode skips unreachable private node and activates it automatically once reachable', async () => {
  const registryFile = writeTempRegistry([PUBLIC_NODE])
  let client
  try {
    client = new EventEmitter()
    let probeAttempts = 0
    const pool = initializeNodes(client, { clientsettings: { nodes: [] } }, {
      env: {
        LAVALINK_PRIVATE_ENABLED: 'auto',
        LAVALINK_HOST: '127.0.0.1',
        LAVALINK_PORT: '2333',
        LAVALINK_PASSWORD: 'local-secret-password',
        LAVALINK_NODES_FILE: registryFile,
        LAVALINK_DEFAULT_NODE: 'auto',
      },
      autoProbeDelaysMs: [0, 20],
      probeNode: async () => {
        probeAttempts += 1
        return probeAttempts >= 2
      },
    })

    // Initially only the public node is configured on Manager (zero connection spam when local Lavalink is off).
    assert.deepEqual(client.nyxlink.nodes.nodeConfigs.map(n => n.identifier), ['public-demo'])

    // Simulate initialized Manager with connected public node.
    client.nyxlink.initialized = true
    const publicNode = { identifier: 'public-demo', connected: true, state: NodeState.READY, sessionId: 'pub-1', penalties: 0 }
    client.nyxlink.nodes.nodes.set('public-demo', publicNode)
    const connected = []
    const originalAdd = client.nyxlink.nodes.add.bind(client.nyxlink.nodes)
    client.nyxlink.nodes.add = config => {
      originalAdd(config)
      const created = client.nyxlink.nodes.nodes.get(config.identifier)
      created.connect = () => {
        connected.push(config.identifier)
        created.connected = true
        created.state = NodeState.READY
        created.sessionId = 'priv-1'
      }
    }

    await new Promise(resolve => setTimeout(resolve, 60))

    assert.deepEqual(connected, ['private-primary'])
    assert.equal(pool.choose('guild-1')?.identifier, 'private-primary')
    client.stopNodes()
  } finally {
    client?.stopNodes?.()
    fs.rmSync(registryFile, { force: true })
  }
})
