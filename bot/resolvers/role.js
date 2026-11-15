'use strict'

const { ValidationError } = require('../core/errors')

const ROLE_MENTION_RE = /^<@&(\d{17,20})>$/
const SNOWFLAKE_RE = /^\d{17,20}$/

/**
 * Extracts a role Snowflake ID from `<@&id>` or raw ID.
 * @param {string} raw
 * @returns {string | null}
 */
function parseRoleId(raw) {
  const token = String(raw || '').trim()
  if (!token) return null
  const mention = token.match(ROLE_MENTION_RE)
  if (mention) return mention[1]
  if (SNOWFLAKE_RE.test(token)) return token
  return null
}

/**
 * Resolves a Guild Role from Slash option or Prefix string token.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ fetchRemote?: boolean, disallowEveryone?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveRole(ctx, rawOrOptionName, opts = {}) {
  if (!ctx?.guild) {
    return {
      ok: false,
      error: new ValidationError('guild_required_for_role', 'Los roles solo pueden resolverse dentro de un servidor.', {
        userMessageKey: 'common.guildOnly',
      }),
    }
  }

  const optName = opts.optionName || rawOrOptionName
  let role = ctx?.options?.getRole?.(optName) || null

  if (!role || !role.id) {
    const raw = opts.optionName ? rawOrOptionName : (ctx?.options?.getString?.(optName) ?? rawOrOptionName)
    const id = parseRoleId(raw)
    const roles = ctx.guild.roles

    if (id) {
      role = roles?.cache?.get?.(id) || null
      if (!role && opts.fetchRemote !== false && typeof roles?.fetch === 'function') {
        try {
          role = await roles.fetch(id)
        } catch {
          role = null
        }
      }
    }

    if (!role && raw && roles?.cache) {
      const query = String(raw).trim().toLowerCase().replace(/^@/, '')
      role = roles.cache.find((r) => r?.name?.toLowerCase() === query) || null
    }
  }

  if (!role || !role.id) {
    return {
      ok: false,
      error: new ValidationError('invalid_role', 'No se pudo resolver el rol especificado.', {
        userMessageKey: 'resolvers.invalidRole',
      }),
    }
  }

  if (opts.disallowEveryone && role.id === ctx.guild.id) {
    return {
      ok: false,
      error: new ValidationError('everyone_role_disallowed', 'No puedes usar el rol @everyone para esta operación.', {
        userMessageKey: 'resolvers.everyoneDisallowed',
      }),
    }
  }

  return { ok: true, value: role }
}

module.exports = {
  name: 'role',
  parseRoleId,
  resolve: resolveRole,
}
