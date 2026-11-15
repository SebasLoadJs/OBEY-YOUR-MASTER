'use strict'

const { PreconditionError } = require('../core/errors')
const { isOwner } = require('../owner/access')

/**
 * Restricts execution strictly to verified OBEY owner IDs (`OWNER_IDS` / `config.ownerIDS`).
 */
function ownerOnly(ctx) {
  const ownerList = ctx.services?.config?.ownerIDS || ctx.client?.config?.ownerIDS || []
  if (!ctx.userId || !isOwner(ctx.userId, ownerList)) {
    return {
      ok: false,
      error: new PreconditionError('owner_only', 'No tienes autorización de propietario para esta operación.', {
        userMessageKey: 'common.ownerOnly',
      }),
    }
  }
  return { ok: true }
}

module.exports = { name: 'OwnerOnly', check: ownerOnly }
