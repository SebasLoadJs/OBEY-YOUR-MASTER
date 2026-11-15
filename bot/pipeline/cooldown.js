'use strict'

const { PreconditionError } = require('../core/errors')

/**
 * Creates a deterministic, memory-bounded cooldown manager.
 * Cooldowns are only consumed AFTER preconditions & validation succeed.
 */
function createCooldownStore(options = {}) {
  const entries = new Map()
  const maxEntries = Number(options.maxEntries) || 50_000
  const nowFn = typeof options.now === 'function' ? options.now : () => Date.now()

  function buildKey(descriptor, ctx) {
    const scope = descriptor.cooldownScope || 'user'
    const cmdKey = descriptor.cooldownKey || descriptor.name || descriptor.id || 'command'
    const userId = ctx?.userId || 'anon'
    if (scope === 'guild') return `guild:${ctx?.guildId || 'dm'}:${cmdKey}`
    if (scope === 'channel') return `chan:${ctx?.channelId || 'none'}:${cmdKey}`
    if (scope === 'guildUser') return `gu:${ctx?.guildId || 'dm'}:${userId}:${cmdKey}`
    return `user:${userId}:${cmdKey}`
  }

  function pruneExpired(now) {
    if (entries.size < maxEntries) return
    for (const [key, expiresAt] of entries) {
      if (expiresAt <= now) entries.delete(key)
    }
    if (entries.size >= maxEntries) {
      const overflow = entries.size - Math.floor(maxEntries * 0.8)
      let removed = 0
      for (const key of entries.keys()) {
        entries.delete(key)
        removed += 1
        if (removed >= overflow) break
      }
    }
  }

  /**
   * Checks remaining cooldown without modifying state.
   * @param {any} ctx
   * @param {any} descriptor
   * @returns {{ ok: true, key: string, cooldownMs: number } | { ok: false, key: string, remainingMs: number, error: PreconditionError }}
   */
  function check(ctx, descriptor = {}) {
    const cooldownSec = Number(descriptor.cooldown ?? descriptor.cooldownSeconds ?? 0)
    const cooldownMs = Number(descriptor.cooldownMs ?? (cooldownSec > 0 ? cooldownSec * 1000 : 0))
    const key = buildKey(descriptor, ctx)
    if (!Number.isFinite(cooldownMs) || cooldownMs <= 0) {
      return { ok: true, key, cooldownMs: 0 }
    }

    const now = nowFn()
    const expiresAt = entries.get(key) || 0
    if (expiresAt > now) {
      const remainingMs = expiresAt - now
      const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000))
      return {
        ok: false,
        key,
        remainingMs,
        error: new PreconditionError('cooldown_active', `Espera ${secondsLeft}s antes de volver a usar este comando.`, {
          userMessageKey: 'common.cooldown',
          details: { remainingMs, secondsLeft },
        }),
      }
    }

    entries.delete(key)
    return { ok: true, key, cooldownMs }
  }

  /**
   * Consumes cooldown after command guards and input validation have passed.
   */
  function consume(key, cooldownMs) {
    if (!cooldownMs || cooldownMs <= 0) return
    const now = nowFn()
    pruneExpired(now)
    entries.set(key, now + cooldownMs)
  }

  function clear(key) {
    entries.delete(key)
  }

  function resetAll() {
    entries.clear()
  }

  function size() {
    return entries.size
  }

  return Object.freeze({
    check,
    consume,
    clear,
    resetAll,
    size,
  })
}

const defaultCooldownStore = createCooldownStore()

module.exports = {
  createCooldownStore,
  defaultCooldownStore,
}
