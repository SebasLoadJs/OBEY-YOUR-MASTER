'use strict'

const { toErrorTag } = require('../core/errors')

const GUILD_EVENTS = new Set([
  'messageCreate',
  'messageUpdate',
  'messageDelete',
  'messageDeleteBulk',
  'messageReactionAdd',
  'messageReactionRemove',
  'messageReactionRemoveAll',
  'guildMemberAdd',
  'guildMemberRemove',
  'guildMemberUpdate',
  'guildCreate',
  'guildDelete',
  'guildUpdate',
  'guildBanAdd',
  'guildBanRemove',
  'voiceStateUpdate',
  'interactionCreate',
  'channelCreate',
  'channelDelete',
  'channelUpdate',
  'roleCreate',
  'roleDelete',
  'roleUpdate',
  'inviteCreate',
  'inviteDelete',
  'threadCreate',
  'threadDelete',
  'emojiCreate',
  'emojiDelete',
  'stickerCreate',
  'stickerDelete',
  'guildScheduledEventCreate',
  'guildScheduledEventDelete',
])

/**
 * Tracks all event listeners explicitly without monkey-patching EventEmitter methods.
 * Supports safe deterministic unregistration per owner or globally on shutdown.
 */
function createListenerStore(options = {}) {
  const logger = options.logger || null
  const attached = []
  const seenIds = new Set()

  /**
   * Registers an event listener with optional dbReady/shuttingDown guild gating and error boundary.
   * @param {{
   *   id?: string,
   *   owner?: string,
   *   emitter: import('node:events').EventEmitter & { _dbReady?: boolean, _shuttingDown?: boolean },
   *   event: string,
   *   once?: boolean,
   *   guildGated?: boolean,
   *   mapReadyToDbReady?: boolean,
   *   execute: (...args: any[]) => unknown
   * }} spec
   */
  function attach(spec) {
    const {
      id = null,
      owner = 'runtime',
      emitter,
      event,
      once = false,
      guildGated = GUILD_EVENTS.has(event),
      mapReadyToDbReady = false,
      execute,
    } = spec

    if (!emitter || typeof emitter.on !== 'function' || typeof emitter.removeListener !== 'function') {
      throw new TypeError('ListenerStore.attach requires a valid EventEmitter')
    }
    if (typeof execute !== 'function') {
      throw new TypeError(`Listener '${id || event}' requires an execute function`)
    }
    if (id && seenIds.has(id)) {
      throw new Error(`Duplicate listener id: ${id}`)
    }
    if (id) seenIds.add(id)

    const targetEvent = mapReadyToDbReady && event === 'ready' ? 'dbReady' : event
    const wrapped = function (...args) {
      if (guildGated && (!emitter._dbReady || emitter._shuttingDown)) return undefined
      try {
        const result = execute(...args)
        return Promise.resolve(result).catch(error => {
          logger?.error?.('Listener', `${owner}:${targetEvent} failed`, toErrorTag(error))
        })
      } catch (error) {
        logger?.error?.('Listener', `${owner}:${targetEvent} failed synchronously`, toErrorTag(error))
        return undefined
      }
    }

    if (once && typeof emitter.once === 'function') emitter.once(targetEvent, wrapped)
    else emitter.on(targetEvent, wrapped)

    const record = { id, owner, emitter, event: targetEvent, once, wrapped }
    attached.push(record)
    return () => detachRecord(record)
  }

  function detachRecord(record) {
    const index = attached.indexOf(record)
    if (index === -1) return false
    attached.splice(index, 1)
    if (record.id) seenIds.delete(record.id)
    record.emitter.removeListener(record.event, record.wrapped)
    return true
  }

  function unregisterOwner(owner) {
    let removed = 0
    for (const record of [...attached]) {
      if (record.owner === owner && detachRecord(record)) removed++
    }
    return removed
  }

  function unregisterAll() {
    let removed = 0
    for (const record of [...attached]) {
      if (detachRecord(record)) removed++
    }
    return removed
  }

  function list() {
    return attached.map(({ id, owner, event, once }) => ({ id, owner, event, once }))
  }

  function count() {
    return attached.length
  }

  return Object.freeze({
    GUILD_EVENTS,
    attach,
    unregisterOwner,
    unregisterAll,
    list,
    count,
  })
}

module.exports = { createListenerStore, GUILD_EVENTS }
