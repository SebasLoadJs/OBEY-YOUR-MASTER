'use strict'

const { ValidationError } = require('../core/errors')

const MESSAGE_LINK_RE = /^https?:\/\/(?:ptb\.|canary\.)?discord\.com\/channels\/(\d{17,20}|@me)\/(\d{17,20})\/(\d{17,20})\/?$/
const SNOWFLAKE_RE = /^\d{17,20}$/

/**
 * Resolves a Discord Message either from a Discord message URL or message ID in the current channel.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ sameGuild?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveMessage(ctx, rawOrOptionName, opts = {}) {
  const optName = opts.optionName || rawOrOptionName
  const native = opts.optionName ? null : ctx?.options?.getString?.(optName)
  const raw = String(native ?? rawOrOptionName ?? '').trim()

  if (!raw) {
    return {
      ok: false,
      error: new ValidationError('invalid_message', 'Debes indicar un ID o enlace de mensaje válido.', {
        userMessageKey: 'resolvers.invalidMessage',
      }),
    }
  }

  const link = raw.match(MESSAGE_LINK_RE)
  if (link) {
    const [, guildId, channelId, messageId] = link
    if (opts.sameGuild !== false && ctx?.guildId && guildId !== ctx.guildId) {
      return {
        ok: false,
        error: new ValidationError('message_wrong_guild', 'El enlace pertenece a otro servidor.', {
          userMessageKey: 'resolvers.messageWrongGuild',
        }),
      }
    }
    const targetChannel =
      ctx?.guild?.channels?.cache?.get?.(channelId) ||
      ctx?.client?.channels?.cache?.get?.(channelId) ||
      (await ctx?.client?.channels?.fetch?.(channelId).catch(() => null))

    if (!targetChannel?.messages?.fetch) {
      return {
        ok: false,
        error: new ValidationError('message_channel_not_found', 'No tengo acceso al canal del mensaje enlazado.', {
          userMessageKey: 'resolvers.invalidChannel',
        }),
      }
    }

    const msg = await targetChannel.messages.fetch(messageId).catch(() => null)
    if (msg) return { ok: true, value: msg }
  } else if (SNOWFLAKE_RE.test(raw) && ctx?.channel?.messages?.fetch) {
    const cached = ctx.channel.messages.cache?.get?.(raw) || null
    if (cached) return { ok: true, value: cached }
    const fetched = await ctx.channel.messages.fetch(raw).catch(() => null)
    if (fetched) return { ok: true, value: fetched }
  }

  return {
    ok: false,
    error: new ValidationError('invalid_message', 'No se pudo localizar el mensaje especificado.', {
      userMessageKey: 'resolvers.invalidMessage',
    }),
  }
}

module.exports = {
  name: 'message',
  resolve: resolveMessage,
}
