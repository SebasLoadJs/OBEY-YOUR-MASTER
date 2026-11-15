'use strict'

const { createModuleStore } = require('../stores/ModuleStore')
const { createCommandStore } = require('../stores/CommandStore')
const { createListenerStore } = require('../stores/ListenerStore')
const { createInteractionStore } = require('../stores/InteractionStore')
const { createTaskStore } = require('../stores/TaskStore')

/**
 * Canonical Registry acting as the single source of truth across bot execution,
 * command publication, contextual help, and public API metadata.
 */
function createRegistry(options = {}) {
  const logger = options.logger || null
  const modules = createModuleStore({ logger })
  const commands = createCommandStore({ logger })
  const listeners = createListenerStore({ logger })
  const interactions = createInteractionStore()
  const tasks = createTaskStore({ logger })

  /**
   * Registers a full module manifest along with any bundled commands/interactions/listeners.
   * Rolls back module sub-registrations if validation fails midway so no partial ghosts remain.
   * @param {Record<string, unknown>} manifest
   * @param {{ service?: unknown, emitter?: any }} [ctx]
   */
  function registerModule(manifest, ctx = {}) {
    const entry = modules.register(manifest, ctx.service || null)
    const cleanups = []
    try {
      for (const cmd of entry.manifest.commands) {
        const registered = commands.register(/** @type {Record<string, unknown>} */ (cmd))
        if (registered) cleanups.push(() => commands.unregister(registered.slashPath))
      }
      for (const interaction of entry.manifest.interactions) {
        if (interaction && typeof interaction === 'object' && 'execute' in interaction) {
          const registered = interactions.register(/** @type {Record<string, unknown>} */ (interaction))
          cleanups.push(() => interactions.unregister(registered.kind, registered.id))
        }
      }
      if (ctx.emitter) {
        for (const listener of entry.manifest.listeners) {
          if (listener && typeof listener === 'object' && 'execute' in listener) {
            const def = /** @type {any} */ (listener)
            const detach = listeners.attach({
              id: `${entry.id}:${def.id}`,
              owner: entry.id,
              emitter: ctx.emitter,
              event: def.event,
              once: Boolean(def.once),
              guildGated: def.guildGated,
              mapReadyToDbReady: Boolean(def.mapReadyToDbReady),
              execute: def.execute,
            })
            cleanups.push(detach)
          }
        }
      }
      return entry
    } catch (error) {
      for (const rollback of cleanups.reverse()) rollback()
      modules.unregister(entry.id)
      throw error
    }
  }

  function snapshotDiagnostics() {
    const moduleOrder = modules.resolveOrder()
    return {
      modules: modules.list().map(m => ({
        id: m.id,
        version: m.version,
        capabilities: modules.evaluateCapabilities(m.id),
      })),
      order: moduleOrder.order,
      disabledModules: moduleOrder.disabled,
      commandCounts: {
        prefix: commands.list().prefix.length,
        slash: commands.list().slash.length,
        aliasConflicts: commands.list().conflicts.length,
      },
      listeners: listeners.count(),
      interactions: interactions.list().length,
      tasks: tasks.list().length,
    }
  }

  return Object.freeze({
    modules,
    commands,
    listeners,
    interactions,
    tasks,
    registerModule,
    snapshotDiagnostics,
  })
}

module.exports = { createRegistry }
