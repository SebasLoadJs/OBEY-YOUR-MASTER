const assert = require('node:assert/strict')
const test = require('node:test')
const { searchCatalogNodes } = require('../bot/modulos/musica/datos/catalogo')

test('catalog telemetry correlates attempts and completion without keeping private fields', () => {
  const { createCatalogTelemetry } = require('../handlers/music/catalog-telemetry')
  const rows = []; let time = 0
  const telemetry = createCatalogTelemetry({ write: row => rows.push(row), now: () => time })
  const operation = telemetry.start('web')
  const finish = operation.attempt('albums', 'spotify', 'lavalink')
  time = 810; finish('rate_limited')
  operation.complete({ albums: 'unavailable' })
  assert.equal(rows[0].event, 'music_catalog_attempt')
  assert.equal(rows[0].requestId, rows[1].requestId)
  assert.equal(rows[0].entryPoint, 'web')
  assert.equal(rows[0].durationMs, 810)
  assert.equal(rows[0].outcome, 'rate_limited')
  const metrics = telemetry.snapshot()
  assert.equal(metrics.completed, 1)
  assert.equal(metrics.attempts[0].errors, 1)
  assert.equal(metrics.attempts[0].p50UpperMs, 1000)
  assert.equal(metrics.attempts[0].p95UpperMs, 1000)
})

test('telemetry labels are finite and snapshots cannot mutate internal counts', () => {
  const { createCatalogTelemetry } = require('../handlers/music/catalog-telemetry')
  const rows = [], telemetry = createCatalogTelemetry({ write: row => rows.push(row) })
  for (let index = 0; index < 500; index++) {
    const operation = telemetry.start('private actor ' + index)
    operation.attempt('private query ' + index, 'secret host ' + index, 'private node ' + index)('credential ' + index)
    operation.complete({ 'private guild': 'secret reason' })
  }
  const metrics = telemetry.snapshot()
  assert.equal(metrics.attempts.length, 1)
  assert.doesNotMatch(JSON.stringify(rows) + JSON.stringify(metrics), /private|secret|credential/)
  metrics.attempts[0].buckets[0].count = 99999
  assert.notEqual(telemetry.snapshot().attempts[0].buckets[0].count, 99999)
})

test('superseded attempts finish only once and do not inflate provider errors', () => {
  const { createCatalogTelemetry } = require('../handlers/music/catalog-telemetry')
  const telemetry = createCatalogTelemetry({ write: () => {} })
  const operation = telemetry.start('discord'), finish = operation.attempt('tracks', 'spotify', 'nodelink')
  finish('superseded'); finish('timeout')
  operation.complete({ tracks: 'ready' }); operation.complete({ tracks: 'unavailable' })
  const metrics = telemetry.snapshot()
  assert.equal(metrics.attempts[0].count, 1)
  assert.equal(metrics.attempts[0].errors, 0)
  assert.equal(metrics.completed, 1)
})

test('latency percentiles reflect the slow tail and retain cumulative histogram counts', () => {
  const { createCatalogTelemetry } = require('../handlers/music/catalog-telemetry')
  let time = 0
  const telemetry = createCatalogTelemetry({ write: () => {}, now: () => time })
  const operation = telemetry.start('internal')
  for (let index = 0; index < 20; index++) {
    const finish = operation.attempt('tracks', 'spotify', 'nodelink')
    time += index < 18 ? 5 : 810
    finish('ready')
  }
  const metric = telemetry.snapshot().attempts[0]
  assert.equal(metric.p50UpperMs, 10)
  assert.equal(metric.p95UpperMs, 1000)
  assert.equal(metric.buckets.find(bucket => bucket.leMs === 10).count, 18)
  assert.equal(metric.buckets.at(-1).count, 20)
})

test('concurrent callers share one measured provider operation and keep their entry points', async t => {
  const lines = []; t.mock.method(console, 'info', line => lines.push(JSON.parse(line)))
  let finish
  const client = { nyxlink: { search: () => new Promise(resolve => { finish = resolve }) } }, nodes = [{ name: 'node' }]
  const first = searchCatalogNodes(client, nodes, 'Hello', undefined, { kind: 'tracks', source: 'spotify', entryPoint: 'web' })
  const second = searchCatalogNodes(client, nodes, 'Hello', undefined, { kind: 'tracks', source: 'spotify', entryPoint: 'discord' })
  await new Promise(resolve => setImmediate(resolve))
  finish({ loadType: 'empty', tracks: [] })
  await Promise.all([first, second])
  const shared = lines.find(row => row.event === 'music_catalog_cache')
  assert.equal(shared.mode, 'shared')
  assert.equal(shared.entryPoint, 'discord')
  assert.equal(lines.filter(row => row.event === 'music_catalog_attempt').length, 1)
  assert.equal(lines.find(row => row.event === 'music_catalog_complete').operationId, shared.operationId)
  const metrics = require('../handlers/music/catalog-telemetry').catalogTelemetry(client).snapshot()
  assert.equal(metrics.sharedWaits, 1)
  assert.equal(metrics.completed, 1)
})

test('provider failures and cache reuse emit safe correlated JSON from actual catalog calls', async t => {
  const lines = []; t.mock.method(console, 'info', line => lines.push(JSON.parse(line)))
  const client = { nyxlink: { search: async () => { throw Object.assign(Error('private token=secret'), { statusCode: 429 }) } } }
  const nodes = [{ name: 'private hostname', native: { backend: { kind: 'lavalink' } } }]
  await searchCatalogNodes(client, nodes, 'private query', undefined, { kind: 'tracks', source: 'spotify', entryPoint: 'web' })
  await searchCatalogNodes(client, nodes, 'private query', undefined, { kind: 'tracks', source: 'spotify', entryPoint: 'discord' })
  const attempt = lines.find(row => row.event === 'music_catalog_attempt'), cache = lines.find(row => row.event === 'music_catalog_cache')
  assert.equal(attempt.outcome, 'rate_limited')
  assert.equal(cache.operationId, attempt.operationId)
  assert.notEqual(cache.requestId, attempt.requestId)
  assert.equal(cache.entryPoint, 'discord')
  assert.doesNotMatch(JSON.stringify(lines), /private|secret|token=/)
})

test('a telemetry sink failure cannot change search results', async t => {
  t.mock.method(console, 'info', () => { throw Error('log transport unavailable') })
  const client = { nyxlink: { search: async () => ({ loadType: 'empty', tracks: [] }) } }
  const result = await searchCatalogNodes(client, [{ name: 'node' }], 'Hello', undefined, { kind: 'tracks', source: 'spotify' })
  assert.equal(result.statuses.tracks, 'empty')
})
