'use strict'

const { ValidationError } = require('../core/errors')

/**
 * Resolves a Discord Attachment from Slash option or Prefix message attachments.
 * @param {any} ctx
 * @param {string} [optionName]
 * @param {{ allowedPrefixes?: string[], maxBytes?: number, index?: number }} [opts]
 * @returns {Promise<{ ok: true, value: any } | { ok: false, error: ValidationError }>}
 */
async function resolveAttachment(ctx, optionName = 'attachment', opts = {}) {
  let attachment = ctx?.options?.getAttachment?.(optionName) || null

  if (!attachment && ctx?.message?.attachments) {
    const idx = Number.isInteger(opts.index) ? opts.index : 0
    if (typeof ctx.message.attachments.at === 'function') {
      attachment = ctx.message.attachments.at(idx) || null
    } else {
      const list = [...ctx.message.attachments.values()]
      attachment = list[idx] || null
    }
  }

  if (!attachment) {
    return {
      ok: false,
      error: new ValidationError('missing_attachment', 'Debes adjuntar un archivo válido.', {
        userMessageKey: 'resolvers.missingAttachment',
      }),
    }
  }

  if (Array.isArray(opts.allowedPrefixes) && opts.allowedPrefixes.length > 0) {
    const contentType = String(attachment.contentType || '').toLowerCase()
    const matches = opts.allowedPrefixes.some((prefix) => contentType.startsWith(prefix.toLowerCase()))
    if (!matches) {
      return {
        ok: false,
        error: new ValidationError('invalid_attachment_type', 'El formato del archivo adjunto no está permitido.', {
          userMessageKey: 'resolvers.invalidAttachmentType',
          details: { contentType, allowedPrefixes: opts.allowedPrefixes },
        }),
      }
    }
  }

  if (typeof opts.maxBytes === 'number' && typeof attachment.size === 'number' && attachment.size > opts.maxBytes) {
    return {
      ok: false,
      error: new ValidationError('attachment_too_large', 'El archivo adjunto excede el tamaño máximo permitido.', {
        userMessageKey: 'resolvers.attachmentTooLarge',
        details: { size: attachment.size, maxBytes: opts.maxBytes },
      }),
    }
  }

  return { ok: true, value: attachment }
}

module.exports = {
  name: 'attachment',
  resolve: resolveAttachment,
}
