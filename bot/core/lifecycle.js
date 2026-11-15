'use strict'

const { LIFECYCLE_STATES } = require('./contracts')
const { LifecycleError, toErrorTag } = require('./errors')

/**
 * Explicit runtime lifecycle state machine with ordered topological startup
 * and deadline-bounded shutdown draining TaskStore, ListenerStore, HTTP/Socket.IO, and NyxLink/Mongo.
 */
function createLifecycle(options = {}) {
  const logger = options.logger || null
  const registry = options.registry || null
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 20000
  const processApi = options.processApi || process

  let state = 'created'
  let pendingShutdown = null
  let requestedExitCode = 0
  const startupSteps = []
  const shutdownSteps = []
  const degradedReasons = []

  function getState() {
    return state
  }

  function transition(next) {
    if (!LIFECYCLE_STATES.includes(next)) {
      throw new LifecycleError('invalid_lifecycle_state', `Unknown lifecycle state: ${next}`)
    }
    state = next
    return state
  }

  function addStartupStep(name, execute, opts = {}) {
    startupSteps.push({ name, execute, critical: opts.critical !== false })
  }

  function addShutdownStep(name, execute) {
    shutdownSteps.push({ name, execute })
  }

  /**
   * Executes startup steps deterministically in order; non-critical failures move runtime to 'degraded'.
   */
  async function start() {
    if (state !== 'created' && state !== 'stopped') {
      throw new LifecycleError('invalid_lifecycle_transition', `Cannot start runtime from state '${state}'`)
    }
    degradedReasons.length = 0
    transition('initializing')

    for (const step of startupSteps) {
      try {
        await step.execute()
      } catch (error) {
        if (step.critical) {
          transition('failed')
          logger?.error?.('Runtime', `Critical boot step '${step.name}' failed`, toErrorTag(error))
          throw error
        }
        degradedReasons.push({ step: step.name, error: toErrorTag(error) })
        logger?.warn?.('Runtime', `Non-critical step '${step.name}' degraded`, toErrorTag(error))
      }
    }

    const moduleStatus = registry?.modules?.resolveOrder?.()
    if (moduleStatus?.order?.length) {
      for (const moduleId of moduleStatus.order) {
        const entry = registry.modules.get(moduleId)
        if (!entry?.manifest?.initialize) continue
        try {
          await entry.manifest.initialize(options.moduleContext || {})
        } catch (error) {
          degradedReasons.push({ step: `module:${moduleId}`, error: toErrorTag(error) })
          logger?.error?.('Module', `Module '${moduleId}' failed initialize`, toErrorTag(error))
        }
      }
    }
    if (moduleStatus?.disabled?.length) {
      for (const disabled of moduleStatus.disabled) {
        degradedReasons.push({ step: `module:${disabled.id}`, error: { name: 'ModuleBlocked', code: 'dependency_blocked' } })
      }
    }

    transition(degradedReasons.length > 0 ? 'degraded' : 'ready')
    return {
      state,
      degradedReasons: [...degradedReasons],
    }
  }

  /**
   * Coordinated idempotent shutdown draining tasks, module hooks, listeners, HTTP server, and legacy hooks.
   */
  function shutdown(exitCode = 0) {
    requestedExitCode = Math.max(requestedExitCode, exitCode)
    if (pendingShutdown) return pendingShutdown

    transition('stopping')
    if (options.client) options.client._shuttingDown = true

    pendingShutdown = (async () => {
      let failed = false
      const timer = setTimeout(() => {
        logger?.error?.('Shutdown', 'Deadline exceeded, forcing process exit')
        processApi.exit(1)
      }, timeoutMs)
      timer.unref?.()

      if (registry?.tasks) {
        const taskResult = await registry.tasks.stopAll()
        if (taskResult.errors.length > 0) failed = true
      }

      if (registry?.modules) {
        const modules = [...registry.modules.list()].reverse()
        for (const manifest of modules) {
          if (typeof manifest.shutdown !== 'function') continue
          try {
            await manifest.shutdown(options.moduleContext || {})
          } catch (error) {
            failed = true
            logger?.error?.('Shutdown', `Module '${manifest.id}' shutdown failed`, toErrorTag(error))
          }
        }
      }

      for (const step of shutdownSteps) {
        try {
          await step.execute()
        } catch (error) {
          failed = true
          logger?.error?.('Shutdown', `Step '${step.name}' failed`, toErrorTag(error))
        }
      }

      if (registry?.listeners) {
        try {
          registry.listeners.unregisterAll()
        } catch (error) {
          failed = true
          logger?.error?.('Shutdown', 'Listener cleanup failed', toErrorTag(error))
        }
      }

      clearTimeout(timer)
      const finalCode = failed ? 1 : requestedExitCode
      transition(failed ? 'failed' : 'stopped')
      if (options.exitOnShutdown !== false) {
        processApi.exit(finalCode)
      }
      return { exitCode: finalCode, failed, state }
    })()

    return pendingShutdown
  }

  return Object.freeze({
    getState,
    addStartupStep,
    addShutdownStep,
    start,
    shutdown,
    degradedReasons: () => [...degradedReasons],
  })
}

module.exports = { createLifecycle }
