'use strict'

const { toErrorTag } = require('../core/errors')

/**
 * Centralizes CronJobs, intervals, timeouts, and background worker handles
 * so every scheduled unit of work is deterministically stopped during shutdown.
 */
function createTaskStore(options = {}) {
  const logger = options.logger || null
  const tasks = new Map()

  /**
   * @param {string} id
   * @param {{ kind?: 'cron'|'interval'|'timeout'|'worker'|'service', stop: () => (Promise<unknown>|unknown), meta?: Record<string, unknown> }} spec
   */
  function register(id, spec) {
    if (!id || typeof id !== 'string') throw new TypeError('TaskStore.register requires a string id')
    if (!spec || typeof spec.stop !== 'function') throw new TypeError(`Task '${id}' requires a stop() function`)
    if (tasks.has(id)) {
      throw new Error(`Duplicate task registration: ${id}`)
    }
    const entry = {
      id,
      kind: spec.kind || 'service',
      stop: spec.stop,
      meta: spec.meta || null,
      stopped: false,
      registeredAt: Date.now(),
    }
    tasks.set(id, entry)
    return entry
  }

  /**
   * Registers a CronJob-compatible instance ({ stop() }) and returns it.
   * @template {{ stop?: () => unknown, running?: boolean }} T
   * @param {string} id
   * @param {T} job
   * @returns {T}
   */
  function registerCron(id, job) {
    register(id, {
      kind: 'cron',
      stop: () => job?.stop?.(),
    })
    return job
  }

  /**
   * Registers a managed interval and clears it automatically on shutdown.
   * @param {string} id
   * @param {() => unknown} handler
   * @param {number} intervalMs
   */
  function scheduleInterval(id, handler, intervalMs) {
    const timer = setInterval(() => {
      try {
        Promise.resolve(handler()).catch(err => logger?.error?.('Jobs', `Interval '${id}' rejected`, toErrorTag(err)))
      } catch (err) {
        logger?.error?.('Jobs', `Interval '${id}' threw`, toErrorTag(err))
      }
    }, intervalMs)
    timer.unref?.()
    register(id, {
      kind: 'interval',
      stop: () => clearInterval(timer),
      meta: { intervalMs },
    })
    return timer
  }

  async function unregister(id) {
    const entry = tasks.get(id)
    if (!entry) return false
    if (!entry.stopped) {
      entry.stopped = true
      await entry.stop()
    }
    tasks.delete(id)
    return true
  }

  async function stopAll() {
    const stopped = []
    const errors = []
    for (const [id, entry] of [...tasks.entries()].reverse()) {
      if (entry.stopped) {
        tasks.delete(id)
        continue
      }
      entry.stopped = true
      try {
        await entry.stop()
        stopped.push(id)
      } catch (error) {
        errors.push({ id, error: toErrorTag(error) })
        logger?.error?.('Jobs', `Failed stopping task '${id}'`, toErrorTag(error))
      } finally {
        tasks.delete(id)
      }
    }
    return { stopped, errors }
  }

  function list() {
    return [...tasks.values()].map(({ id, kind, stopped, meta }) => ({ id, kind, stopped, meta }))
  }

  function has(id) {
    return tasks.has(id)
  }

  return Object.freeze({
    register,
    registerCron,
    scheduleInterval,
    unregister,
    stopAll,
    list,
    has,
  })
}

module.exports = { createTaskStore }
