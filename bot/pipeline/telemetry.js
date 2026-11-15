'use strict'

const { toErrorTag } = require('../core/errors')

/**
 * Records structured telemetry for a pipeline execution without leaking PII or tokens.
 * @param {any} ctx
 * @param {{ command: string, transport: string, outcome: 'ok' | 'rejected' | 'error', durationMs: number, error?: unknown }} metric
 */
function recordExecutionTelemetry(ctx, metric) {
  const payload = {
    requestId: ctx?.requestId || null,
    command: metric.command || 'unknown',
    transport: metric.transport || ctx?.transport || 'slash',
    guildId: ctx?.guildId || null,
    outcome: metric.outcome,
    durationMs: Math.round(metric.durationMs * 100) / 100,
    ...(metric.error ? { error: toErrorTag(metric.error) } : {}),
  }

  if (metric.outcome === 'error') {
    ctx?.logger?.error?.('Runtime execution error', payload)
  } else if (metric.outcome === 'rejected') {
    ctx?.logger?.debug?.('Runtime execution rejected', payload)
  } else {
    ctx?.logger?.debug?.('Runtime execution completed', payload)
  }

  const telemetryHook = ctx?.services?.telemetry?.recordExecution
  if (typeof telemetryHook === 'function') {
    try {
      telemetryHook(payload)
    } catch {
      // Telemetry hooks must never fail user execution
    }
  }

  return payload
}

module.exports = {
  recordExecutionTelemetry,
}
