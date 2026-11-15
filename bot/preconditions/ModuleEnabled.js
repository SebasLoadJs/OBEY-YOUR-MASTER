'use strict'

const { PreconditionError } = require('../core/errors')
const { commandCategoryEnabled } = require('../runtime/policy')

/**
 * Checks whether a command category or module is enabled for the active guild.
 */
function moduleEnabled(ctx, options = {}) {
  if (!ctx.guildId) return { ok: true }
  const category = options.category || options.moduleId
  if (!category) return { ok: true }

  const settings = ctx.services?.settings?.get?.(ctx.guildId) || ctx.client?.settings?.get?.(ctx.guildId) || {}
  if (!commandCategoryEnabled(settings, category)) {
    return {
      ok: false,
      error: new PreconditionError('module_disabled', `El módulo '${category}' está desactivado en este servidor.`),
    }
  }
  return { ok: true }
}

module.exports = { name: 'ModuleEnabled', check: moduleEnabled }
