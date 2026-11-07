const { randomUUID } = require('node:crypto')
const { performance } = require('node:perf_hooks')

const BOUNDS = [10, 25, 50, 100, 250, 500, 1000, 2000, 3500, 6500, 8000, 10000, Infinity]
const KINDS = ['tracks', 'albums', 'artists', 'playlists']
const SOURCES = ['spotify', 'applemusic', 'ytmusic', 'youtube']
const OUTCOMES = ['ready', 'empty', 'superseded', 'timeout', 'rate_limited', 'provider_auth', 'plugin_unavailable', 'provider_unavailable', 'search_failed']
const entry = value => ['web', 'web_api', 'discord', 'internal'].includes(value) ? value : 'internal'
const label = (value, allowed) => allowed.includes(value) ? value : 'unknown'

function createCatalogTelemetry({ write = row => console.info(JSON.stringify(row)), now = () => performance.now() } = {}) {
  const series = new Map(), started = now()
  let completed = 0, cacheHits = 0, sharedWaits = 0
  const emit = row => { try { write(row) } catch { /* Telemetry never changes playback/search behavior. */ } }
  function start(entryPoint) {
    const operationId = randomUUID(), started = now()
    const context = { requestId: operationId, operationId, entryPoint: entry(entryPoint) }
    let complete = false
    return {
      operationId,
      attempt(kind, source, backend) {
        const labels = { kind: label(kind, KINDS), source: label(source, SOURCES), backend: label(backend, ['lavalink', 'nodelink']) }
        const started = now(); let finished = false
        return outcome => {
          if (finished) return
          finished = true
          outcome = OUTCOMES.includes(outcome) ? outcome : 'search_failed'
          const durationMs = Math.max(0, Math.round(now() - started)), key = JSON.stringify(labels)
          if (!series.has(key)) series.set(key, { ...labels, count: 0, errors: 0, outcomes: {}, buckets: BOUNDS.map(() => 0) })
          const metric = series.get(key)
          metric.count++; metric.errors += Number(!['ready', 'empty', 'superseded'].includes(outcome))
          metric.outcomes[outcome] = (metric.outcomes[outcome] || 0) + 1
          metric.buckets[BOUNDS.findIndex(bound => durationMs <= bound)]++
          emit({ event: 'music_catalog_attempt', ...context, ...labels, outcome, durationMs })
        }
      },
      skip(kind, source, reason) {
        emit({ event: 'music_catalog_skipped', ...context, kind: label(kind, KINDS), source: label(source, SOURCES),
          reason: reason === 'source_unsupported' ? reason : 'plugin_unavailable' })
      },
      complete(statuses) {
        if (complete) return
        complete = true; completed++
        const safeStatuses = Object.fromEntries(KINDS.filter(kind => Object.hasOwn(statuses, kind))
          .map(kind => [kind, label(statuses[kind], ['ready', 'empty', 'unavailable', 'unsupported'])]))
        emit({ event: 'music_catalog_complete', ...context, statuses: safeStatuses, durationMs: Math.max(0, Math.round(now() - started)) })
      },
    }
  }
  return {
    start,
    cache(operationId, entryPoint, pending) {
      if (pending) sharedWaits++; else cacheHits++
      emit({ event: 'music_catalog_cache', requestId: randomUUID(), operationId, entryPoint: entry(entryPoint), mode: pending ? 'shared' : 'hit' })
    },
    snapshot() {
      return { uptimeMs: Math.max(0, Math.round(now() - started)), completed, cacheHits, sharedWaits,
        attempts: [...series.values()].map(metric => {
          let count = 0
          const buckets = metric.buckets.map((value, index) => ({ leMs: Number.isFinite(BOUNDS[index]) ? BOUNDS[index] : null, count: count += value }))
          const percentile = fraction => buckets.find(bucket => bucket.count >= Math.ceil(metric.count * fraction))?.leMs ?? null
          return { ...metric, outcomes: { ...metric.outcomes }, buckets, p50UpperMs: percentile(0.5), p95UpperMs: percentile(0.95) }
        }) }
    },
  }
}
const clients = new WeakMap()
function catalogTelemetry(client) {
  if (!clients.has(client)) clients.set(client, createCatalogTelemetry())
  return clients.get(client)
}
module.exports = { createCatalogTelemetry, catalogTelemetry }
