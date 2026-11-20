'use strict'

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js')
const emojiUi = require('../assets/system')
const embedMeta = require('./metadata')

const TONE_COLORS = {
  brand: 0xf43f5e,
  music: 0x5865f2,
  success: 0x10b981,
  warning: 0xf59e0b,
  danger: 0xef4444,
  neutral: 0x2b2d31,
}

function resolvePublicBaseUrl() {
  const raw = String(process.env.WEB_URL || process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '')
  return /^https?:\/\//i.test(raw) ? raw : null
}

/**
 * Builds a consistent OBEY status embed with sanitized title/description/fields.
 */
function statusEmbed({
  title = null,
  description = '',
  tone = 'brand',
  fields = [],
  footer = null,
  thumbnail = null,
} = {}) {
  const embed = new EmbedBuilder()
    .setColor(TONE_COLORS[tone] ?? TONE_COLORS.brand)
    .setTimestamp()

  if (title) embed.setTitle(emojiUi.limit(String(title), 256))
  if (description) embed.setDescription(emojiUi.limit(String(description), 4096))
  if (Array.isArray(fields) && fields.length > 0) {
    embed.addFields(
      fields.slice(0, 25).map((f) => ({
        name: emojiUi.limit(String(f.name || '—'), 256),
        value: emojiUi.limit(String(f.value || '—'), 1024),
        inline: Boolean(f.inline),
      }))
    )
  }
  if (footer) {
    const normalized = embedMeta.asFooter(footer)
    if (normalized) embed.setFooter(normalized)
  }
  if (thumbnail && /^https?:\/\//i.test(String(thumbnail))) {
    embed.setThumbnail(String(thumbnail))
  }
  return embed
}

/**
 * Returns an ActionRow with a single link button to the OBEY Web Studio/Panel, or null if no public URL is set.
 */
function webLinkRow(label = 'Abrir en la Web', path = '/panel') {
  const base = resolvePublicBaseUrl()
  if (!base) return null
  const suffix = String(path || '/').startsWith('/') ? path : `/${path}`
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel(emojiUi.plain(label).slice(0, 80) || 'Abrir Web')
      .setURL(`${base}${suffix}`)
  )
}

/**
 * Builds a reusable confirmation row for destructive or sensitive bot actions.
 */
function confirmRow({
  confirmId,
  cancelId,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = true,
} = {}) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(confirmId)
      .setLabel(emojiUi.plain(confirmLabel).slice(0, 80))
      .setStyle(danger ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(cancelId)
      .setLabel(emojiUi.plain(cancelLabel).slice(0, 80))
      .setStyle(ButtonStyle.Secondary)
  )
}

/**
 * Formats a bold label + monospace/inline value pair for Discord embed descriptions.
 */
function highlight(label, value, { code = true } = {}) {
  const safeLabel = emojiUi.plain(String(label || '')).trim()
  const safeValue = String(value ?? '—').trim() || '—'
  return code ? `**${safeLabel}:** \`${safeValue}\`` : `**${safeLabel}:** ${safeValue}`
}

/**
 * Formats an uppercase pill-like badge for Discord markdown.
 */
function badge(text) {
  const clean = emojiUi.plain(String(text || '')).trim().toUpperCase()
  return clean ? `\`[ ${clean} ]\`` : ''
}

/**
 * Builds a structured summary embed for moderation, music, economy, or utility actions.
 */
function actionSummary({
  title,
  actor = null,
  target = null,
  reason = null,
  tone = 'brand',
  fields = [],
  footer = null,
} = {}) {
  const lines = []
  if (actor) lines.push(highlight('Ejecutado por', actor, { code: false }))
  if (target) lines.push(highlight('Objetivo', target, { code: false }))
  if (reason) lines.push(highlight('Motivo', reason, { code: false }))
  lines.push(highlight('Momento', `<t:${Math.floor(Date.now() / 1000)}:R>`, { code: false }))

  return statusEmbed({
    title,
    description: lines.join('\n'),
    tone,
    fields,
    footer,
  })
}

module.exports = {
  TONE_COLORS,
  resolvePublicBaseUrl,
  statusEmbed,
  webLinkRow,
  confirmRow,
  highlight,
  badge,
  actionSummary,
}
