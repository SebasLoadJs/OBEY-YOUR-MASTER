'use strict'

/**
 * Lightweight explicit dependency container replacing free-form `client.*` mutation.
 * Services are registered explicitly at composition time without global lookup magic.
 * @param {Record<string, unknown>} [initial]
 */
function createContainer(initial = {}) {
  const entries = new Map(Object.entries(initial))

  /**
   * Registers or replaces an explicit named dependency.
   * @template T
   * @param {string} name
   * @param {T} value
   * @param {{ overwrite?: boolean }} [options]
   * @returns {T}
   */
  function register(name, value, options = {}) {
    if (!name || typeof name !== 'string') {
      throw new TypeError('Dependency name must be a non-empty string')
    }
    if (entries.has(name) && options.overwrite !== true) {
      throw new Error(`Duplicate dependency registration: ${name}`)
    }
    entries.set(name, value)
    return value
  }

  /**
   * Resolves a registered dependency, throwing loudly if missing.
   * @template T
   * @param {string} name
   * @returns {T}
   */
  function resolve(name) {
    if (!entries.has(name)) {
      throw new Error(`Missing required dependency: ${name}`)
    }
    return /** @type {T} */ (entries.get(name))
  }

  /**
   * Resolves an optional dependency without throwing.
   * @template T
   * @param {string} name
   * @param {T | null} [fallback]
   * @returns {T | null}
   */
  function get(name, fallback = null) {
    return entries.has(name) ? /** @type {T} */ (entries.get(name)) : fallback
  }

  function has(name) {
    return entries.has(name)
  }

  function keys() {
    return [...entries.keys()]
  }

  /**
   * Returns a read-only plain object snapshot of registered services for ExecuteContext injection.
   * @returns {Record<string, unknown>}
   */
  function snapshot() {
    return Object.freeze(Object.fromEntries(entries.entries()))
  }

  return Object.freeze({
    register,
    resolve,
    get,
    has,
    keys,
    snapshot,
  })
}

module.exports = { createContainer }
