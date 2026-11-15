'use strict'

const { PermissionsBitField } = require('discord.js')
const { PermissionError } = require('../core/errors')

/**
 * Normalizes legacy permission names (e.g. Spanish `'Administrador'`) into Discord.js bitfield flags.
 * @param {Array<string|bigint>} permissions
 * @returns {Array<string|bigint>}
 */
function normalizePermissionFlags(permissions = []) {
  return (permissions || []).map(p => (p === 'Administrador' ? 'Administrator' : p))
}

/**
 * Checks required Discord member permissions plus guild owner and configured `adminroles` overrides.
 */
function userPermissions(ctx, options = {}) {
  const required = normalizePermissionFlags(options.permissions || [])
  if (required.length === 0) return { ok: true }

  if (!ctx.guild || !ctx.member) {
    return {
      ok: false,
      error: new PermissionError('guild_member_required', 'Se requiere contexto de miembro del servidor.'),
    }
  }

  if (ctx.guild.ownerId && ctx.guild.ownerId === ctx.userId) {
    return { ok: true }
  }

  let hasDiscordPerms = false
  try {
    hasDiscordPerms = Boolean(ctx.member.permissions?.has?.(new PermissionsBitField(required)))
  } catch {
    hasDiscordPerms = false
  }

  if (hasDiscordPerms) return { ok: true }

  // Allow guild-configured admin/DJ overrides only when explicitly enabled on the precondition.
  if (options.allowAdminRoles) {
    const settings = ctx.services?.settings?.get?.(ctx.guildId) || ctx.client?.settings?.get?.(ctx.guildId) || {}
    const adminRoles = [
      ...(settings.adminroles || []),
      ...(options.commandName ? settings.cmdadminroles?.[options.commandName] || [] : []),
    ]
    const matchesAdminRole =
      adminRoles.includes(ctx.userId) ||
      adminRoles.some(roleId => ctx.member.roles?.cache?.has?.(roleId))
    if (matchesAdminRole) return { ok: true }
  }

  return {
    ok: false,
    error: new PermissionError('missing_user_permissions', `Faltan permisos: ${required.join(', ')}`, {
      details: { missing: required },
    }),
  }
}

module.exports = {
  name: 'UserPermissions',
  normalizePermissionFlags,
  check: userPermissions,
}
