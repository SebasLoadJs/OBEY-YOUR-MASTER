'use strict'

const { InteractionSchema } = require('../core/contracts')

/**
 * Unified interaction router supporting exact IDs, versioned namespaces (e.g. `music:player:pause:v1`),
 * and legacy compatibility aliases (`mp_*`, `mq_*`, `m2_*`, `hm_*`, etc.) for already-published messages.
 */
function createInteractionStore() {
  const exact = new Map()
  const prefixes = []
  const legacyAliases = new Map()
  const seenDefinitions = new Map()

  /**
   * @param {Record<string, unknown>} rawDefinition
   */
  function register(rawDefinition) {
    const def = InteractionSchema.parse(rawDefinition)
    const key = `${def.kind}:${def.id}`
    if (seenDefinitions.has(key)) {
      throw new Error(`Duplicate interaction handler: ${key}`)
    }
    const frozen = Object.freeze({ ...def, kind: def.kind })
    seenDefinitions.set(key, frozen)

    if (def.match === 'prefix') {
      prefixes.push(frozen)
      // Longest prefix takes precedence to keep nested namespaces deterministic.
      prefixes.sort((a, b) => b.id.length - a.id.length)
    } else {
      exact.set(key, frozen)
    }

    for (const alias of def.aliases) {
      if (legacyAliases.has(alias)) {
        throw new Error(`Duplicate interaction legacy alias '${alias}' -> '${def.id}'`)
      }
      legacyAliases.set(alias, frozen)
    }

    return frozen
  }

  function unregister(kind, id) {
    const key = `${kind}:${id}`
    const existing = seenDefinitions.get(key)
    if (!existing) return false
    seenDefinitions.delete(key)
    exact.delete(key)
    const idx = prefixes.indexOf(existing)
    if (idx !== -1) prefixes.splice(idx, 1)
    for (const alias of existing.aliases) {
      if (legacyAliases.get(alias) === existing) legacyAliases.delete(alias)
    }
    return true
  }

  /**
   * Resolves a component/modal/context/autocomplete interaction by customId or command name.
   * @param {'button'|'select'|'modal'|'contextMenu'|'autocomplete'} kind
   * @param {string} customId
   */
  function resolve(kind, customId) {
    if (!customId || typeof customId !== 'string') return null
    const direct = exact.get(`${kind}:${customId}`)
    if (direct) return direct

    const aliased = legacyAliases.get(customId)
    if (aliased && aliased.kind === kind) return aliased

    for (const entry of prefixes) {
      if (entry.kind === kind && customId.startsWith(entry.id)) {
        return entry
      }
    }

    for (const [alias, handler] of legacyAliases.entries()) {
      if (handler.kind === kind && (alias.endsWith(':') || alias.endsWith('_')) && customId.startsWith(alias)) {
        return handler
      }
    }
    return null
  }

  function list() {
    return [...seenDefinitions.values()]
  }

  function has(kind, id) {
    return seenDefinitions.has(`${kind}:${id}`)
  }

  return Object.freeze({
    register,
    unregister,
    resolve,
    list,
    has,
  })
}

module.exports = { createInteractionStore }
