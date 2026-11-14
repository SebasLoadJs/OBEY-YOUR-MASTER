'use strict'
const { consola } = require('consola')
const cfonts = require('cfonts')

const SECRET_KEY_PATTERN = /(token|password|secret|mongourl|authorization|cookie)/i

/**
 * Recursively redacts sensitive fields from log payloads.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
function redactSecrets(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value
  if (typeof value === 'string') return value
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : value.stack,
    }
  }
  if (Array.isArray(value)) return value.map(item => redactSecrets(item, depth + 1))
  if (typeof value === 'object') {
    const out = {}
    for (const [key, val] of Object.entries(value)) {
      out[key] = SECRET_KEY_PATTERN.test(key) ? '[REDACTED]' : redactSecrets(val, depth + 1)
    }
    return out
  }
  return value
}

function createLogger(baseConsola = consola, options = {}) {
  const format = options.format || process.env.LOG_FORMAT || 'pretty'
  const baseContext = options.context || {}

  function scope(tag) {
    return tag ? baseConsola.withTag(String(tag)) : baseConsola
  }

  function emitJson(level, tag, message, args) {
    const meta = args.length === 1 && typeof args[0] === 'object' && args[0] !== null
      ? redactSecrets(args[0])
      : args.length > 0
        ? { details: redactSecrets(args) }
        : {}
    const payload = {
      timestamp: new Date().toISOString(),
      level,
      tag: tag || baseContext.tag || 'APP',
      ...redactSecrets(baseContext),
      message: String(message),
      ...meta,
    }
    const stream = level === 'error' || level === 'warn' ? process.stderr : process.stdout
    stream.write(`${JSON.stringify(payload)}\n`)
    return payload
  }

  function logWith(level, tag, message, ...args) {
    if (format === 'json') {
      return emitJson(level, tag, message, args)
    }
    const safeArgs = args.map(arg => redactSecrets(arg))
    const target = scope(tag || baseContext.tag)
    const fn = typeof target[level] === 'function' ? target[level].bind(target) : target.info.bind(target)
    return fn(message, ...safeArgs)
  }

  /**
   * Renderiza el banner ASCII principal en consola usando cfonts + consola.
   */
  function printBanner(title = 'OBEY', subtitle = 'OBEY YOUR MASTER • V6 ARCHITECTURE') {
    const rendered = cfonts.render(title, {
      font: 'block',
      align: 'left',
      colors: ['magenta', 'cyan'],
      background: 'transparent',
      letterSpacing: 1,
      lineHeight: 1,
      space: false,
    })
    if (rendered?.string) process.stdout.write(`${rendered.string}\n`)
    baseConsola.box(subtitle)
    return { banner: rendered?.string || '', subtitle }
  }

  function child(context = {}) {
    const merged = { ...baseContext, ...context }
    const tag = merged.tag || 'APP'
    const childInstance = createLogger(baseConsola, { format, context: merged })
    return {
      ...childInstance,
      info: (message, ...args) => childInstance.info(tag, message, ...args),
      success: (message, ...args) => childInstance.success(tag, message, ...args),
      warn: (message, ...args) => childInstance.warn(tag, message, ...args),
      error: (message, ...args) => childInstance.error(tag, message, ...args),
      ready: (message, ...args) => childInstance.ready(tag, message, ...args),
    }
  }

  return {
    consola: baseConsola,
    scope,
    child,
    redactSecrets,
    printBanner,
    info: (tag, message, ...args) => logWith('info', tag, message, ...args),
    success: (tag, message, ...args) => logWith('success', tag, message, ...args),
    warn: (tag, message, ...args) => logWith('warn', tag, message, ...args),
    error: (tag, message, ...args) => logWith('error', tag, message, ...args),
    ready: (tag, message, ...args) => logWith('ready', tag, message, ...args),
  }
}

/**
 * Inicializa y adjunta el servicio de logger en `client.logger`.
 */
function initLogger(client) {
  const logger = createLogger()
  if (client && typeof client === 'object') {
    client.logger = logger
  }
  return logger
}

module.exports = { createLogger, initLogger, redactSecrets }
