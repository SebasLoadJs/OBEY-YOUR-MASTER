'use strict'

const { CommandSchema } = require('../core/contracts')
const { PREFERRED_ALIASES } = require('../runtime/registry')
const { isRestrictedCommand } = require('../runtime/policy')

/**
 * Canonical single-source-of-truth command index bridging legacy prefix/slash objects
 * and modern hybrid `defineCommand()` definitions without maintaining dual catalogs.
 */
function createCommandStore(options = {}) {
  const logger = options.logger || null
  const declarative = new Map()
  const prefixByName = new Map()
  const prefixAliases = new Map()
  const slashByPath = new Map()
  const aliasConflicts = []

  function rebuildPrefixAliases() {
    prefixAliases.clear()
    aliasConflicts.length = 0
    const sorted = [...prefixByName.values()].sort((a, b) => a.name.localeCompare(b.name))
    for (const command of sorted) {
      for (const rawAlias of command.aliases || []) {
        const alias = String(rawAlias).trim().toLowerCase()
        if (!alias || alias === command.name || prefixByName.has(alias) || isRestrictedCommand({ name: alias })) {
          continue
        }
        const previous = prefixAliases.get(alias)
        if (previous && previous !== command.name) {
          aliasConflicts.push({ alias, candidates: [previous, command.name] })
          if (PREFERRED_ALIASES[alias] === command.name) {
            prefixAliases.set(alias, command.name)
          }
        } else {
          prefixAliases.set(alias, command.name)
        }
      }
    }
  }

  /**
   * Registers a modern declarative command definition (`defineCommand()`).
   * @param {Record<string, unknown>} rawDefinition
   */
  function register(rawDefinition) {
    const def = CommandSchema.parse(rawDefinition)
    const name = def.name.toLowerCase()
    if (isRestrictedCommand(def, def.category)) return null

    const slashPath = def.group
      ? `${def.group}.${def.subgroup ? `${def.subgroup}.` : ''}${name}`
      : name

    if (def.transports.includes('prefix') && prefixByName.has(name)) {
      throw new Error(`Duplicate prefix command: ${name}`)
    }
    if (def.transports.includes('slash') && slashByPath.has(slashPath)) {
      throw new Error(`Duplicate slash command path: ${slashPath}`)
    }

    const entry = Object.freeze({
      ...def,
      name,
      slashPath,
      source: 'declarative',
    })
    declarative.set(`${name}@${slashPath}`, entry)

    if (def.transports.includes('prefix')) {
      prefixByName.set(name, entry)
      rebuildPrefixAliases()
    }
    if (def.transports.includes('slash')) {
      slashByPath.set(slashPath, entry)
    }

    return entry
  }

  /**
   * Registers an unmigrated legacy prefix command under the same canonical index.
   * @param {Record<string, any>} command
   */
  function registerLegacyPrefix(command) {
    if (!command || typeof command.name !== 'string') return null
    if (isRestrictedCommand(command, command.category)) return null
    const name = command.name.trim().toLowerCase()
    if (!name) return null
    if (prefixByName.has(name)) {
      logger?.warn?.('Commands', `Skipping duplicate legacy prefix command '${name}'`)
      return null
    }
    const entry = Object.freeze({
      ...command,
      name,
      aliases: Array.isArray(command.aliases) ? [...command.aliases] : [],
      transports: ['prefix'],
      source: 'legacy',
    })
    prefixByName.set(name, entry)
    rebuildPrefixAliases()
    return entry
  }

  /**
   * Registers an unmigrated legacy slash command by canonical slash path (e.g. `music.play` or `plan`).
   * @param {string} slashPath
   * @param {Record<string, any>} command
   */
  function registerLegacySlash(slashPath, command) {
    if (!command || typeof slashPath !== 'string') return null
    if (isRestrictedCommand(command)) return null
    const key = slashPath.trim().toLowerCase()
    if (!key) return null
    if (slashByPath.has(key)) {
      logger?.warn?.('Commands', `Skipping duplicate legacy slash command '${key}'`)
      return null
    }
    const entry = Object.freeze({
      ...command,
      slashPath: key,
      name: String(command.name || key.split('.').at(-1)).toLowerCase(),
      transports: ['slash'],
      source: 'legacy',
    })
    slashByPath.set(key, entry)
    return entry
  }

  function resolvePrefix(input) {
    if (typeof input !== 'string') return null
    const token = input.trim().toLowerCase()
    if (!token) return null
    if (prefixByName.has(token)) return prefixByName.get(token)
    const target = prefixAliases.get(token)
    return target ? prefixByName.get(target) || null : null
  }

  function resolveSlash(pathParts) {
    const key = Array.isArray(pathParts)
      ? pathParts.filter(Boolean).map(p => String(p).toLowerCase()).join('.')
      : String(pathParts || '').trim().toLowerCase()
    if (!key) return null
    return slashByPath.get(key) || null
  }

  function get(identifier) {
    return resolvePrefix(identifier) || resolveSlash(identifier)
  }

  function has(identifier) {
    return Boolean(get(identifier))
  }

  function unregister(identifier) {
    const key = String(identifier || '').trim().toLowerCase()
    let removed = false
    if (prefixByName.delete(key)) {
      removed = true
      rebuildPrefixAliases()
    }
    if (slashByPath.delete(key)) {
      removed = true
    }
    for (const [decKey, value] of declarative.entries()) {
      if (value.name === key || value.slashPath === key) {
        declarative.delete(decKey)
        removed = true
      }
    }
    return removed
  }

  function list() {
    return {
      prefix: [...prefixByName.values()],
      slash: [...slashByPath.values()],
      aliases: new Map(prefixAliases),
      conflicts: [...aliasConflicts],
    }
  }

  return Object.freeze({
    register,
    registerLegacyPrefix,
    registerLegacySlash,
    resolvePrefix,
    resolveSlash,
    get,
    has,
    unregister,
    list,
  })
}

module.exports = { createCommandStore }
