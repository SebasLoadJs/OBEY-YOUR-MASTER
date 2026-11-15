'use strict'

const { ValidationError } = require('../core/errors')

const CHANNEL_MENTION_RE = /^<#(\d{17,20})>$/
const SNOWFLAKE_RE = /^\d{17,20}$/

/**
 * Extracts a channel Snowflake ID from `<#id>` or raw ID.
 * @param {string} raw
 * @returns {string | null}
 */
function parseChannelId(raw) {
  const token = String(raw || '').trim()
  if (!token) return null
  const mention = token.match(CHANNEL_MENTION_RE)
  if (mention) return mention[1]
  if (SNOWFLAKE_RE.test(token)) return token
  return null
}

/**
 * Resolves a Guild/Client channel with optional allowed channel types check.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ allowedTypes?: number[], fetchRemote?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveChannel(ctx, rawOrOptionName, opts = {}) {
  const optName = opts.optionName || rawOrOptionName
  let channel = ctx?.options?.getChannel?.(optName) || null

  if (!channel || !channel.id) {
    const raw = opts.optionName ? rawOrOptionName : (ctx?.options?.getString?.(optName) ?? rawOrOptionName)
    const id = parseChannelId(raw)
    const guildChannels = ctx?.guild?.channels
    const clientChannels = ctx?.client?.channels

    if (id) {
      channel =
        guildChannels?.cache?.get?.(id) ||
        clientChannels?.cache?.get?.(id) ||
        null

      if (!channel && opts.fetchRemote !== false) {
        try {
          if (typeof guildChannels?.fetch === 'function') {
            channel = await guildChannels.fetch(id)
          } else if (typeof clientChannels?.fetch === 'function') {
            channel = await clientChannels.fetch(id)
          }
        } catch {
          channel = null
        }
      }
    }

    if (!channel && raw && guildChannels?.cache) {
      const query = String(raw).trim().toLowerCase().replace(/^#/, '')
      channel = guildChannels.cache.find((c) => c?.name?.toLowerCase() === query) || null
    }
  }

  if (!channel || !channel.id) {
    return {
      ok: false,
      error: new ValidationError('invalid_channel', 'No se encontró el canal especificado.', {
        userMessageKey: 'resolvers.invalidChannel',
      }),
    }
  }

  if (Array.isArray(opts.allowedTypes) && opts.allowedTypes.length > 0) {
    if (!opts.allowedTypes.includes(channel.type)) {
      return {
        ok: false,
        error: new ValidationError('invalid_channel_type', 'El tipo de canal no es válido para esta acción.', {
          userMessageKey: 'resolvers.invalidChannelType',
          details: { type: channel.type, allowedTypes: opts.allowedTypes },
        }),
      }
    }
  }

  return { ok: true, value: channel }
}

module.exports = {
  name: 'channel',
  parseChannelId,
  resolve: resolveChannel,
}
