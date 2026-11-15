'use strict'

const { registry } = require('../../services/assets/registry')
const { isExpiredInteractionError, ObeyError } = require('../core/errors')
const { resolveExecutionLocale, translateOrFallback } = require('./localization')

/**
 * Formats and dispatches a safe user-facing rejection or error response.
 * Never leaks internal stack traces, secrets, or unvalidated raw exceptions.
 * @param {any} ctx
 * @param {unknown} error
 */
async function presentPipelineError(ctx, error) {
  const locale = resolveExecutionLocale(ctx)
  const isExpected = error instanceof ObeyError && error.status < 500
  const fallbackMessage = isExpected
    ? error.message
    : translateOrFallback(locale, 'common.commandError', {}, 'Ocurrió un error al ejecutar esta acción.')

  const localizedMessage =
    error instanceof ObeyError && error.userMessageKey
      ? translateOrFallback(locale, error.userMessageKey, error.details || {}, fallbackMessage)
      : fallbackMessage

  let icon = isExpected ? '⚠️' : '❌'
  try {
    icon = registry.markup(isExpected ? 'icon.warning' : 'icon.error') || registry.markup('icon.error') || icon
  } catch {
    // Keep safe Unicode fallback if asset key lookup fails
  }
  const payload = {
    content: `${icon} ${localizedMessage}`.trim(),
    embeds: [],
    components: [],
    allowedMentions: { parse: [] },
    ephemeral: Boolean(ctx?.interaction),
  }

  try {
    if (ctx?.interaction) {
      if (ctx.interaction.deferred || ctx.interaction.replied) {
        const { ephemeral: _ignored, ...editPayload } = payload
        await ctx.edit(editPayload)
        return
      }
    }
    await ctx?.reply?.(payload)
  } catch (replyError) {
    if (!isExpiredInteractionError(replyError)) {
      ctx?.logger?.warn?.('Pipeline error reply failed', { error: replyError?.message })
    }
  }
}

module.exports = {
  presentPipelineError,
}
