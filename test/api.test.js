'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createLogger, redactSecrets } = require('../services/logger')
const { registerApi } = require('../api')

test('services/logger redacts sensitive keys recursively', () => {
  const cleaned = redactSecrets({
    token: 'abc',
    mongourl: 'mongodb://secret',
    nested: { password: '123', clientSecret: 'xyz', ok: 'visible' },
  })

  assert.equal(cleaned.token, '[REDACTED]')
  assert.equal(cleaned.mongourl, '[REDACTED]')
  assert.equal(cleaned.nested.password, '[REDACTED]')
  assert.equal(cleaned.nested.clientSecret, '[REDACTED]')
  assert.equal(cleaned.nested.ok, 'visible')
})

test('services/logger emits structured JSON and supports child context', () => {
  const lines = []
  const origWrite = process.stdout.write
  process.stdout.write = chunk => {
    lines.push(String(chunk))
    return true
  }
  try {
    const logger = createLogger(undefined, { format: 'json' })
    const reqLog = logger.child({ tag: 'API', requestId: 'req-123' })
    reqLog.info('Request ok', { statusCode: 200, token: 'secret-token' })
  } finally {
    process.stdout.write = origWrite
  }

  assert.equal(lines.length, 1)
  const parsed = JSON.parse(lines[0])
  assert.equal(parsed.level, 'info')
  assert.equal(parsed.tag, 'API')
  assert.equal(parsed.requestId, 'req-123')
  assert.equal(parsed.statusCode, 200)
  assert.equal(parsed.token, '[REDACTED]')
})

test('api/index.js registers public features, health, and guarded nodes routes', async () => {
  const routes = []
  const middlewares = []
  const app = {
    use: fn => middlewares.push(fn),
    get: (path, ...fns) => routes.push({ method: 'GET', path, handler: fns.at(-1) }),
    post: (path, ...fns) => routes.push({ method: 'POST', path, handler: fns.at(-1) }),
    put: (path, ...fns) => routes.push({ method: 'PUT', path, handler: fns.at(-1) }),
    delete: (path, ...fns) => routes.push({ method: 'DELETE', path, handler: fns.at(-1) }),
  }

  const fakeClient = {
    guilds: { cache: new Map([['123', { id: '123', name: 'Guild' }]]) },
    slashCommands: new Map([['ping', { name: 'ping', description: 'Latency', category: 'info' }]]),
    isReady: () => true,
    music: {
      getNodes: guildId => ({ guildId, nodes: ['Main Lavalink'] }),
      setNodePreference: async (guildId, nodeId) => ({ guildId, selected: nodeId }),
    },
  }

  registerApi(app, fakeClient, {
    canManageGuild: () => true,
    requireAuth: (req, res, next) => next(),
    requireFreshGuildPermissions: (req, res, next) => next(),
  })

  assert.ok(middlewares.length >= 3)

  const featuresRoute = routes.find(r => r.method === 'GET' && r.path === '/api/public/features')
  const healthRoute = routes.find(r => r.method === 'GET' && r.path === '/api/public/health')
  const commandsRoute = routes.find(r => r.method === 'GET' && r.path === '/api/public/commands')
  const nodesGetRoute = routes.find(r => r.method === 'GET' && r.path === '/api/player/:guildId/nodes')
  const logsGetRoute = routes.find(r => r.method === 'GET' && r.path === '/api/guilds/:guildId/logs/config')
  const welcomeGetRoute = routes.find(r => r.method === 'GET' && r.path === '/api/config/:guildId/welcome')

  assert.ok(featuresRoute)
  assert.ok(healthRoute)
  assert.ok(commandsRoute)
  assert.ok(nodesGetRoute)
  assert.ok(logsGetRoute)
  assert.ok(welcomeGetRoute)

  let featuresJson = null
  featuresRoute.handler({}, { json: payload => { featuresJson = payload } })
  assert.equal(featuresJson.billing.showOnWeb, false)
  assert.equal(featuresJson.topgg.showOnWeb, false)

  let healthJson = null
  healthRoute.handler({}, { json: payload => { healthJson = payload } })
  assert.equal(healthJson.ok, true)
  assert.equal(healthJson.ready, true)
  assert.equal(healthJson.guilds, 1)

  let nodesJson = null
  nodesGetRoute.handler({ params: { guildId: '123' } }, { json: payload => { nodesJson = payload } })
  assert.deepEqual(nodesJson, { guildId: '123', nodes: ['Main Lavalink'] })
})
