const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const test = require('node:test')
const { validateNodes } = require('../services/music/nodes/config')
const { createNodePool } = require('../services/music/nodes')

test('admin view shows the active internal node without exposing its address or password', () => {
  const entries = validateNodes([
    { id: 'internal', host: '127.0.0.1', port: 2333, password: 'private-secret', secure: false, visibility: 'private' },
    { id: 'external', host: 'audio.example.org', port: 443, password: 'public-secret', secure: true, visibility: 'public' },
  ])
  const manager = new EventEmitter()
  manager.nodes = { nodes: new Map() }
  manager.players = new Map([['guild', { node: { identifier: 'internal' } }]])

  const pool = createNodePool(entries)
  pool.attach(manager)
  try {
    const publicView = pool.view('guild')
    assert.deepEqual(publicView.nodes.map(node => node.id), ['external'])
    assert.equal(publicView.currentId, 'auto')

    const adminView = pool.view('guild', { includePrivate: true })
    assert.deepEqual(adminView.nodes.map(node => node.id), ['internal', 'external'])
    assert.equal(adminView.currentId, 'internal')
    assert.equal(adminView.nodes[0].visibility, 'private')
    assert.ok(!JSON.stringify(adminView).includes('private-secret'))
    assert.ok(!JSON.stringify(adminView).includes('127.0.0.1'))
  } finally {
    pool.dispose()
  }
})
