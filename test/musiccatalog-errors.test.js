const assert = require('node:assert/strict')
const test = require('node:test')
const { catalogFailure, publicCatalogReason } = require('../handlers/music/catalog-errors')

test('catalog failures distinguish provider authentication, quotas and timeouts', () => {
  assert.equal(catalogFailure({ response: { status: 401 }, message: 'credential=secret' }), 'provider_auth')
  assert.equal(catalogFailure({ status: 403 }), 'provider_auth')
  assert.equal(catalogFailure({ statusCode: 429 }), 'rate_limited')
  assert.equal(catalogFailure({ code: 'ETIMEDOUT' }), 'timeout')
  assert.equal(catalogFailure({ code: 'metadata_unavailable' }), 'plugin_unavailable')
  assert.equal(catalogFailure({ status: 503 }), 'provider_unavailable')
})
test('unknown upstream reasons cannot escape into a public response', () => {
  const reason = catalogFailure({ message: 'password=not-for-clients' })
  assert.equal(reason, 'search_failed')
  assert.equal(publicCatalogReason('password=not-for-clients'), 'search_failed')
  assert.equal(publicCatalogReason('provider_auth'), 'provider_auth')
})
test('artist lookup failure keeps a public error code and never includes upstream details', async t => {
  const express = require('express')
  const app = express()
  app.use(express.json(), (req, _res, next) => { req.session = { user: { id: 'actor' } }; next() })
  app.post('/search/:guildId', require('../api/rutas/musica/http')({
    client: { music: { search: async () => null }, nodePool: { candidates: () => [] } },
    canManageGuild: () => true
  }))
  const server = app.listen(0, '127.0.0.1')
  await require('node:events').once(server, 'listening')
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)) })
  const response = await fetch(`http://127.0.0.1:${server.address().port}/search/guild`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: 'https://open.spotify.com/artist/1111111111111111111111', kind: 'artist' })
  })
  assert.equal(response.status, 503)
  const payload = await response.json()
  assert.equal(payload.error, 'artist_unavailable')
  assert.deepEqual(payload.tracks, [])
})

test('artist lookup reports rate limits without leaking a private provider exception', async () => {
  const { getArtist } = require('../handlers/music/artists')
  const client = { nodePool: { candidates: () => [{
    name: 'node', rest: { resolve: async () => {
      throw Object.assign(Error('private token=secret'), { status: 429 })
    } }
  }] } }
  const uri = 'https://open.spotify.com/artist/1111111111111111111111'
  await assert.rejects(getArtist(client, uri), error =>
    error.code === 'artist_unavailable' &&
    error.reason === 'rate_limited' &&
    !/secret|token=/.test(error.message))
})
