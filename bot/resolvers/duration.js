'use strict'

const { ValidationError } = require('../core/errors')

const UNIT_MS = Object.freeze({
  ms: 1,
  s: 1000,
  sec: 1000,
  secs: 1000,
  second: 1000,
  seconds: 1000,
  segundo: 1000,
  segundos: 1000,
  m: 60_000,
  min: 60_000,
  mins: 60_000,
  minute: 60_000,
  minutes: 60_000,
  minuto: 60_000,
  minutos: 60_000,
  h: 3_600_000,
  hr: 3_600_000,
  hrs: 3_600_000,
  hour: 3_600_000,
  hours: 3_600_000,
  hora: 3_600_000,
  horas: 3_600_000,
  d: 86_400_000,
  day: 86_400_000,
  days: 86_400_000,
  dia: 86_400_000,
  dias: 86_400_000,
  w: 604_800_000,
  wk: 604_800_000,
  week: 604_800_000,
  weeks: 604_800_000,
  semana: 604_800_000,
  semanas: 604_800_000,
})

const TOKEN_RE = /(\d+(?:\.\d+)?)\s*([a-zA-Z]+)/g

/**
 * Parses compound human duration strings like "1h 30m" or "10s" into milliseconds.
 * Returns null if input is invalid or contains unrecognized tokens.
 * @param {string | number} input
 * @param {number} [defaultUnitMs]
 * @returns {number | null}
 */
function parseDurationMs(input, defaultUnitMs = 1000) {
  if (typeof input === 'number') {
    return Number.isFinite(input) && input >= 0 ? Math.round(input) : null
  }
  const text = String(input || '').trim().toLowerCase()
  if (!text) return null
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    return Math.round(Number(text) * defaultUnitMs)
  }

  let matchedLength = 0
  let total = 0
  const clean = text.replace(/\s+/g, '')
  let match
  TOKEN_RE.lastIndex = 0
  while ((match = TOKEN_RE.exec(clean)) !== null) {
    const qty = Number(match[1])
    const unit = UNIT_MS[match[2]]
    if (!Number.isFinite(qty) || !unit) return null
    total += qty * unit
    matchedLength += match[0].length
  }
  if (matchedLength !== clean.length || total <= 0) return null
  return Math.round(total)
}

/**
 * Resolves a bounded duration in milliseconds from a Slash string/number option or Prefix token.
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {{ minMs?: number, maxMs?: number, defaultUnitMs?: number, optionName?: string }} [opts]
 * @returns {Promise<{ ok: true, value: number } | { ok: false, error: ValidationError }>}
 */
async function resolveDuration(ctx, rawOrOptionName, opts = {}) {
  const optName = opts.optionName || rawOrOptionName
  const native = ctx?.options?.getString?.(optName) ?? ctx?.options?.getInteger?.(optName)
  const raw = opts.optionName ? rawOrOptionName : (native ?? rawOrOptionName)

  const parsed = parseDurationMs(raw, opts.defaultUnitMs ?? 1000)
  if (parsed == null || parsed <= 0) {
    return {
      ok: false,
      error: new ValidationError('invalid_duration', 'La duración proporcionada no es válida (ej: 10m, 2h, 1d).', {
        userMessageKey: 'resolvers.invalidDuration',
      }),
    }
  }

  if (typeof opts.minMs === 'number' && parsed < opts.minMs) {
    return {
      ok: false,
      error: new ValidationError('duration_too_short', `La duración mínima permitida es ${opts.minMs}ms.`, {
        userMessageKey: 'resolvers.durationTooShort',
        details: { minMs: opts.minMs, actualMs: parsed },
      }),
    }
  }

  if (typeof opts.maxMs === 'number' && parsed > opts.maxMs) {
    return {
      ok: false,
      error: new ValidationError('duration_too_long', `La duración máxima permitida es ${opts.maxMs}ms.`, {
        userMessageKey: 'resolvers.durationTooLong',
        details: { maxMs: opts.maxMs, actualMs: parsed },
      }),
    }
  }

  return { ok: true, value: parsed }
}

module.exports = {
  name: 'duration',
  parseDurationMs,
  resolve: resolveDuration,
}
