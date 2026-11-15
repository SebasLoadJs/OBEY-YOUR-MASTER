'use strict'

const { normalizeLocale, localeFor, t } = require('../../services/i18n')

/**
 * Resolves the effective locale for an invocation from ExecutionContext / guild settings.
 * @param {any} ctx
 * @returns {'es' | 'en'}
 */
function resolveExecutionLocale(ctx) {
  if (ctx?.locale) return normalizeLocale(ctx.locale)
  if (ctx?.interaction?.locale) return normalizeLocale(ctx.interaction.locale)
  if (ctx?.client && ctx?.guildId) return localeFor(ctx.client, ctx.guildId)
  if (ctx?.guild?.preferredLocale) return normalizeLocale(ctx.guild.preferredLocale)
  return 'es'
}

/**
 * Translates an i18n key with fallback text.
 * @param {'es' | 'en'} locale
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 * @param {string} [fallback]
 * @returns {string}
 */
function translateOrFallback(locale, key, params = {}, fallback = '') {
  if (!key) return fallback
  try {
    const value = t(locale, key, params)
    if (!value || value === key) return fallback || key
    return value
  } catch {
    return fallback || key
  }
}

module.exports = {
  resolveExecutionLocale,
  translateOrFallback,
}
