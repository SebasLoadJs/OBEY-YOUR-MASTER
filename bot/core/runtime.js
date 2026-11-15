'use strict'

const { createContainer } = require('./container')
const { createRegistry } = require('./registry')
const { createLifecycle } = require('./lifecycle')

/**
 * Creates the cohesive OBEY Runtime connecting explicit DI container, canonical registry,
 * lifecycle coordinator, and execution pipeline entrypoint without turning ObeyClient into a God Object.
 */
function createRuntime(options = {}) {
  const client = options.client || null
  const logger = options.logger || client?.logger || null
  const container = createContainer(options.services || {})
  const registry = createRegistry({ logger })

  const moduleContext = {
    get services() {
      return container.snapshot()
    },
    logger,
    registry,
  }

  const lifecycle = createLifecycle({
    client,
    logger,
    registry,
    moduleContext,
    timeoutMs: options.shutdownTimeoutMs,
    processApi: options.processApi,
    exitOnShutdown: options.exitOnShutdown,
  })

  if (client && typeof client === 'object') {
    client.runtime = null // initialized below once frozen
  }

  function getStatus() {
    return {
      state: lifecycle.getState(),
      degradedReasons: lifecycle.degradedReasons(),
      diagnostics: registry.snapshotDiagnostics(),
    }
  }

  const runtime = Object.freeze({
    client,
    logger,
    container,
    registry,
    lifecycle,
    getStatus,
    start: () => lifecycle.start(),
    shutdown: code => lifecycle.shutdown(code),
  })

  if (client && typeof client === 'object') {
    client.runtime = runtime
  }

  return runtime
}

module.exports = { createRuntime }
