'use strict'

const { ValidationError } = require('../core/errors')
const { parseUserId } = require('./user')

/**
 * Resolves a GuildMember from a Slash option or Prefix raw token within ctx.guild.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ fetchRemote?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveMember(ctx, rawOrOptionName, opts = {}) {
  if (!ctx?.guild) {
    return {
      ok: false,
      error: new ValidationError('guild_required_for_member', 'No se puede resolver un miembro fuera de un servidor.', {
        userMessageKey: 'common.guildOnly',
      }),
    }
  }

  const optName = opts.optionName || rawOrOptionName
  const native = ctx?.options?.getMember?.(optName)
  if (native && typeof native === 'object' && native.id) {
    return { ok: true, value: native }
  }

  const raw = opts.optionName ? rawOrOptionName : (ctx?.options?.getString?.(optName) ?? rawOrOptionName)
  const id = parseUserId(raw)
  const members = ctx.guild.members

  if (id) {
    const cached = members?.cache?.get?.(id) || null
    if (cached) return { ok: true, value: cached }
    if (opts.fetchRemote !== false && typeof members?.fetch === 'function') {
      try {
        const fetched = await members.fetch(id)
        if (fetched) return { ok: true, value: fetched }
      } catch {
        // Fall through
      }
    }
  }

  const query = String(raw || '').trim().toLowerCase().replace(/^@/, '')
  if (query && members?.cache) {
    const found = members.cache.find((m) =>
      m?.displayName?.toLowerCase() === query ||
      m?.user?.username?.toLowerCase() === query ||
      m?.user?.tag?.toLowerCase() === query
    )
    if (found) return { ok: true, value: found }
  }

  return {
    ok: false,
    error: new ValidationError('invalid_member', 'No se encontró ese miembro en el servidor.', {
      userMessageKey: 'resolvers.invalidMember',
      details: { input: String(raw || '').slice(0, 64) },
    }),
  }
}

module.exports = {
  name: 'member',
  resolve: resolveMember,
}
