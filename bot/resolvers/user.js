'use strict'

const { ValidationError } = require('../core/errors')

const USER_MENTION_RE = /^<@!?(\d{17,20})>$/
const SNOWFLAKE_RE = /^\d{17,20}$/

/**
 * Extracts a Snowflake ID from a raw mention or ID token.
 * @param {string} raw
 * @returns {string | null}
 */
function parseUserId(raw) {
  const token = String(raw || '').trim()
  if (!token) return null
  const mention = token.match(USER_MENTION_RE)
  if (mention) return mention[1]
  if (SNOWFLAKE_RE.test(token)) return token
  return null
}

/**
 * Resolves a Discord User from a Slash option or Prefix raw token.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ fetchRemote?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveUser(ctx, rawOrOptionName, opts = {}) {
  const optName = opts.optionName || rawOrOptionName
  const native = ctx?.options?.getUser?.(optName)
  if (native && typeof native === 'object' && native.id) {
    return { ok: true, value: native }
  }

  const raw = opts.optionName ? rawOrOptionName : (ctx?.options?.getString?.(optName) ?? rawOrOptionName)
  const id = parseUserId(raw)
  const client = ctx?.client || ctx?.guild?.client || null
  const cache = client?.users?.cache

  if (id) {
    const cached = cache?.get?.(id) || null
    if (cached) return { ok: true, value: cached }
    if (opts.fetchRemote !== false && typeof client?.users?.fetch === 'function') {
      try {
        const fetched = await client.users.fetch(id)
        if (fetched) return { ok: true, value: fetched }
      } catch {
        // Fall through to structured validation error
      }
    }
  }

  const query = String(raw || '').trim().toLowerCase().replace(/^@/, '')
  if (query && ctx?.guild?.members?.cache) {
    const member = ctx.guild.members.cache.find((m) =>
      m?.user?.username?.toLowerCase() === query ||
      m?.user?.tag?.toLowerCase() === query ||
      m?.displayName?.toLowerCase() === query
    )
    if (member?.user) return { ok: true, value: member.user }
  }

  if (query && cache) {
    const cachedByName = cache.find((u) =>
      u?.username?.toLowerCase() === query || u?.tag?.toLowerCase() === query
    )
    if (cachedByName) return { ok: true, value: cachedByName }
  }

  return {
    ok: false,
    error: new ValidationError('invalid_user', 'No se pudo resolver el usuario especificado.', {
      userMessageKey: 'resolvers.invalidUser',
      details: { input: String(raw || '').slice(0, 64) },
    }),
  }
}

module.exports = {
  name: 'user',
  parseUserId,
  resolve: resolveUser,
}
