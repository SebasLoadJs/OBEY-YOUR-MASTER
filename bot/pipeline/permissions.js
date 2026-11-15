'use strict'

const { runPreconditions } = require('../preconditions')

/**
 * Builds the canonical precondition chain for a command or interaction descriptor and runs it.
 * @param {any} ctx
 * @param {any} descriptor
 * @param {Map<string, Function>} [extraPreconditions]
 */
async function evaluatePermissions(ctx, descriptor = {}, extraPreconditions = null) {
  const refs = []

  if (descriptor.guildOnly) {
    refs.push('GuildOnly')
  }
  if (descriptor.ownerOnly) {
    refs.push('OwnerOnly')
  }
  if (descriptor.category || descriptor.moduleId) {
    refs.push({
      name: 'ModuleEnabled',
      options: {
        category: descriptor.category,
        moduleId: descriptor.moduleId,
      },
    })
  }
  if (descriptor.requiredFeature && (descriptor.moduleId || descriptor.requiredFeature.moduleId)) {
    const feat = typeof descriptor.requiredFeature === 'string'
      ? { moduleId: descriptor.moduleId, capability: descriptor.requiredFeature }
      : descriptor.requiredFeature
    refs.push({ name: 'FeatureAvailable', options: feat })
  }

  const userPerms = descriptor.requiredUserPermissions || descriptor.permissions || []
  if (Array.isArray(userPerms) && userPerms.length > 0) {
    refs.push({
      name: 'UserPermissions',
      options: {
        permissions: userPerms,
        allowAdminRoles: Boolean(descriptor.allowAdminRoles),
        commandName: descriptor.name || null,
      },
    })
  }

  const botPerms = descriptor.requiredBotPermissions || descriptor.requiredpermissions || []
  if (Array.isArray(botPerms) && botPerms.length > 0) {
    refs.push({
      name: 'BotPermissions',
      options: { permissions: botPerms },
    })
  }

  if (Array.isArray(descriptor.preconditions) && descriptor.preconditions.length > 0) {
    refs.push(...descriptor.preconditions)
  }

  if (refs.length === 0) return { ok: true }
  return runPreconditions(ctx, refs, extraPreconditions)
}

module.exports = {
  evaluatePermissions,
}
