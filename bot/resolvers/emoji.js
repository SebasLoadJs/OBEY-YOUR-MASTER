'use strict'

const { ValidationError } = require('../core/errors')

const CUSTOM_EMOJI_RE = /^<(a?):([\w~]{2,32}):(\d{17,20})>$/
const UNICODE_EMOJI_RE = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)$/u

/**
 * Resolves a Discord custom emoji or standard Unicode emoji.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ requireCustom?: boolean, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: { id: string | null, name: string, animated: boolean, raw: string, custom: boolean } } | { ok: false, error: ValidationError }>}
 */
async function resolveEmoji(ctx, rawOrOptionName, opts = {}) {
  const optName = opts.optionName || rawOrOptionName
  const native = opts.optionName ? null : ctx?.options?.getString?.(optName)
  const raw = String(native ?? rawOrOptionName ?? '').trim()

  if (!raw) {
    return {
      ok: false,
      error: new ValidationError('invalid_emoji', 'Debes indicar un emoji válido.', {
        userMessageKey: 'resolvers.invalidEmoji',
      }),
    }
  }

  const customMatch = raw.match(CUSTOM_EMOJI_RE)
  if (customMatch) {
    return {
      ok: true,
      value: {
        id: customMatch[3],
        name: customMatch[2],
        animated: customMatch[1] === 'a',
        raw,
        custom: true,
      },
    }
  }

  const guildEmoji = ctx?.guild?.emojis?.cache?.find?.((e) =>
    e.id === raw || e.name?.toLowerCase() === raw.toLowerCase()
  )
  if (guildEmoji) {
    return {
      ok: true,
      value: {
        id: guildEmoji.id,
        name: guildEmoji.name,
        animated: Boolean(guildEmoji.animated),
        raw: guildEmoji.toString ? guildEmoji.toString() : raw,
        custom: true,
      },
    }
  }

  if (!opts.requireCustom && UNICODE_EMOJI_RE.test(raw)) {
    return {
      ok: true,
      value: {
        id: null,
        name: raw,
        animated: false,
        raw,
        custom: false,
      },
    }
  }

  return {
    ok: false,
    error: new ValidationError('invalid_emoji', 'El emoji proporcionado no es válido o no pertenece a Discord.', {
      userMessageKey: 'resolvers.invalidEmoji',
    }),
  }
}

module.exports = {
  name: 'emoji',
  resolve: resolveEmoji,
}
