const assert = require('node:assert/strict')
const test = require('node:test')
const registerArchitectRoutes = require('../dashboard/architect-routes')

function register() {
  const routes = []
  const app = {
    get(paths, ...handlers) { routes.push({ method: 'GET', paths, handlers }) },
    post(paths, ...handlers) { routes.push({ method: 'POST', paths, handlers }) },
  }
  const client = { architect: {}, guilds: { cache: new Map() } }
  const auth = () => {}, permissions = () => {}
  registerArchitectRoutes(app, client, {
    requireAuth: auth, requireFreshGuildPermissions: permissions,
    canManageGuild: () => false,
  })
  return { routes, auth, permissions }
}

test('Builder and legacy Architect URLs register identical guarded handlers', () => {
  const { routes, auth, permissions } = register()
  assert.ok(routes.length >= 19)
  for (const route of routes) {
    assert.ok(Array.isArray(route.paths), 'routes must accept both public names')
    const [legacy, builder] = route.paths
    assert.ok(legacy.includes('/architect/'))
    assert.equal(builder, legacy.replace('/architect/', '/builder/'))
    assert.equal(route.handlers[0], auth)
    assert.equal(route.handlers[1], permissions)
    assert.equal(typeof route.handlers[2], 'function')
  }
})

test('Builder endpoints preserve method and identity of sensitive operations', () => {
  const { routes } = register()
  const expected = [
    ['GET', '/builder/:guildId'],
    ['GET', '/api/builder/:guildId'],
    ['POST', '/api/builder/:guildId/preview'],
    ['POST', '/api/builder/:guildId/applications/confirm'],
    ['GET', '/api/builder/:guildId/restore-points/:pointId'],
    ['POST', '/api/builder/:guildId/jobs/:jobId/cancel'],
    ['POST', '/api/builder/:guildId/templates/import'],
  ]
  for (const [method, path] of expected) {
    assert.ok(routes.some(route => route.method === method && route.paths.includes(path)),
      'Missing backward-compatible Builder operation: ' + method + ' ' + path)
  }
  assert.equal(routes.filter(route => route.paths.includes('/api/builder/:guildId/applications/confirm')).length, 1)
})

test('Builder permission guard denies access without viewing another guild', async () => {
  const { routes } = register()
  const route = routes.find(route => route.paths.includes('/api/builder/:guildId'))
  const response = { statusCode: null, body: null,
    status(code) { this.statusCode = code; return this },
    json(data) { this.body = data; return this } }
  const req = { params: { guildId: '111111111111111111' }, session: { user: { id: 'u' } } }
  // The caller is authenticated, but that guild does not belong to the client.
  route.handlers[2](req, response, () => { throw Error('must not continue') })
  assert.equal(response.statusCode, 404)
  assert.deepEqual(response.body, { error: 'guild_not_found' })
})
