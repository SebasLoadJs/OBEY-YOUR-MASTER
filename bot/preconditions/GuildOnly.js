'use strict'

const { PreconditionError } = require('../core/errors')

/**
 * Ensures execution happens inside a Discord guild context.
 * @param {import('../core/context').ExecutionContext | any} ctx
 */
function guildOnly(ctx) {
  if (!ctx.guildId || !ctx.guild) {
    return {
      ok: false,
      error: new PreconditionError('guild_only', 'Este comando solo puede ejecutarse dentro de un servidor.', {
        userMessageKey: 'common.guildOnly',
      }),
    }
  }
  return { ok: true }
}

module.exports = { name: 'GuildOnly', check: guildOnly }
