'use strict'

const { ModuleSchema } = require('../core/contracts')

function freezeDeep(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeDeep(child)
    Object.freeze(value)
  }
  return value
}

/**
 * Manages declarative modules, explicit dependencies (DAG + cycle detection),
 * capabilities snapshot, and lifecycle initialization/shutdown hooks.
 */
function createModuleStore(options = {}) {
  const logger = options.logger || null
  const entries = new Map()
  const diagnostics = []

  /**
   * Registers a module manifest and optional bound service facade.
   * @param {Record<string, unknown>} rawManifest
   * @param {unknown} [service]
   */
  function register(rawManifest, service = null) {
    const manifest = ModuleSchema.parse(rawManifest)
    if (entries.has(manifest.id)) {
      throw new Error(`Duplicate module: ${manifest.id}`)
    }
    const frozenManifest = freezeDeep({
      ...manifest,
      commands: [...manifest.commands],
      interactions: [...manifest.interactions],
      listeners: [...manifest.listeners],
      tasks: [...manifest.tasks],
    })
    const entry = {
      id: manifest.id,
      manifest: frozenManifest,
      service,
      state: 'registered',
      error: null,
    }
    entries.set(manifest.id, entry)
    return entry
  }

  function unregister(id) {
    return entries.delete(id)
  }

  function get(id) {
    return entries.get(id) || null
  }

  function has(id) {
    return entries.has(id)
  }

  function list() {
    return [...entries.values()].map(entry => entry.manifest)
  }

  /**
   * Computes deterministic topological initialization order using Kahn's algorithm.
   * Cycles and missing module dependencies are diagnosed without throwing uncontrollably.
   * @param {Set<string>} [externalProviders] Optional infra names like 'nyxlink', 'mongoose', 'redis', 'discord.js', 'socket.io'
   */
  function resolveOrder(externalProviders = new Set(['mongoose', 'nyxlink', 'discord.js', 'socket.io', 'bullmq', 'redis', 'database'])) {
    diagnostics.length = 0
    const ids = [...entries.keys()].sort()
    const indegree = new Map()
    const dependents = new Map()
    const blocked = new Map()

    for (const id of ids) {
      indegree.set(id, 0)
      dependents.set(id, [])
    }

    for (const id of ids) {
      const deps = entries.get(id).manifest.dependencies
      for (const dep of deps) {
        if (dep === id) {
          blocked.set(id, `Self dependency cycle detected on module '${id}'`)
          continue
        }
        if (entries.has(dep)) {
          indegree.set(id, indegree.get(id) + 1)
          dependents.get(dep).push(id)
        } else if (!externalProviders.has(dep)) {
          blocked.set(id, `Missing module dependency '${dep}' required by '${id}'`)
        }
      }
    }

    const queue = ids.filter(id => indegree.get(id) === 0 && !blocked.has(id)).sort()
    const order = []

    while (queue.length > 0) {
      const current = queue.shift()
      order.push(current)
      for (const next of (dependents.get(current) || []).sort()) {
        indegree.set(next, indegree.get(next) - 1)
        if (indegree.get(next) === 0 && !blocked.has(next)) {
          queue.push(next)
          queue.sort()
        }
      }
    }

    const visited = new Set(order)
    const cyclic = []
    for (const id of ids) {
      if (!visited.has(id)) {
        const reason = blocked.get(id) || `Dependency cycle involving module '${id}'`
        cyclic.push({ id, reason })
        const entry = entries.get(id)
        entry.state = 'unavailable'
        entry.error = reason
        diagnostics.push({ level: 'error', moduleId: id, reason })
        logger?.warn?.('Modules', `${id} marked unavailable: ${reason}`)
      }
    }

    return { order, disabled: cyclic, diagnostics: [...diagnostics] }
  }

  /**
   * Evaluates real capability statuses for a module (supports live function predicates).
   * @param {string} id
   */
  function evaluateCapabilities(id) {
    const entry = entries.get(id)
    if (!entry) return null
    if (entry.state === 'unavailable') {
      const out = {}
      for (const key of Object.keys(entry.manifest.capabilities)) {
        out[key] = 'unavailable'
      }
      return out
    }
    const resolved = {}
    for (const [key, value] of Object.entries(entry.manifest.capabilities)) {
      try {
        resolved[key] = typeof value === 'function' ? value(entry.service) : value
      } catch {
        resolved[key] = 'degraded'
      }
    }
    return resolved
  }

  /**
   * Preserves policy resolution contract compatible with existing module registry callers.
   * @param {string} id
   * @param {string} name
   */
  function resolveCapability(id, name) {
    const entry = entries.get(id)
    if (!entry || typeof name !== 'string') return null
    const parts = name.split('.')
    if (parts.length > 2 || (parts.length === 2 && parts[0] !== id)) return null
    const alias = parts.at(-1)
    const action = ({ read: 'view', edit: 'configure', manage: 'configure' })[alias] || alias
    const permission = action === 'view' ? 'read' : action
    if (!Object.hasOwn(entry.manifest.permissions, permission)) return null
    return Object.freeze({ id: `${id}.${action}`, policy: entry.manifest.permissions[permission] })
  }

  return Object.freeze({
    register,
    unregister,
    get,
    has,
    list,
    resolveOrder,
    evaluateCapabilities,
    resolveCapability,
    diagnostics: () => [...diagnostics],
  })
}

module.exports = { createModuleStore }
