'use strict'

const { PermissionsBitField } = require('discord.js')
const { PermissionError } = require('../core/errors')
const { normalizePermissionFlags } = require('./UserPermissions')

/**
 * Verifies the bot itself holds required channel/guild permissions before running commands.
 */
async function botPermissions(ctx, options = {}) {
  const required = normalizePermissionFlags(options.permissions || [])
  if (required.length === 0 || !ctx.guild) return { ok: true }

  const me = ctx.guild.members?.me || (await ctx.guild.members?.fetchMe?.().catch(() => null))
  if (!me) {
    return {
      ok: false,
      error: new PermissionError('bot_member_unavailable', 'No se pudo verificar el estado de permisos del bot.'),
    }
  }

  try {
    const scope = ctx.channel && typeof ctx.channel.permissionsFor === 'function' ? ctx.channel.permissionsFor(me) : me.permissions
    if (scope?.has?.(new PermissionsBitField(required))) return { ok: true }
  } catch {
    // Falls through to explicit missing permission denial below
  }

  return {
    ok: false,
    error: new PermissionError('missing_bot_permissions', `OBEY necesita estos permisos: ${required.join(', ')}`, {
      details: { missing: required },
    }),
  }
}

module.exports = { name: 'BotPermissions', check: botPermissions }
