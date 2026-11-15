'use strict'

const { isExpiredInteractionError } = require('../core/errors')

/**
 * Applies early interaction deferral when declared (`defer` / `deferEphemeral` / `deferUpdate`)
 * without failing on already-acknowledged or expired interactions (10062 / 40060).
 * @param {any} ctx
 * @param {'none' | 'public' | 'ephemeral' | 'update'} [ackMode]
 * @returns {Promise<{ deferred: boolean }>}
 */
async function ensureAcknowledged(ctx, ackMode = 'none') {
  if (!ctx?.interaction || ackMode === 'none') {
    return { deferred: false }
  }
  if (ctx.interaction.deferred || ctx.interaction.replied) {
    return { deferred: Boolean(ctx.interaction.deferred) }
  }

  try {
    if (ackMode === 'update') {
      await ctx.defer({ update: true })
    } else if (ackMode === 'ephemeral') {
      await ctx.defer({ ephemeral: true })
    } else if (ackMode === 'public') {
      await ctx.defer({ ephemeral: false })
    }
    return { deferred: Boolean(ctx.interaction.deferred) }
  } catch (error) {
    if (isExpiredInteractionError(error)) {
      return { deferred: false }
    }
    throw error
  }
}

module.exports = {
  ensureAcknowledged,
}
