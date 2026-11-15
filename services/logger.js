'use strict'
if (process.env.NO_COLOR == null && process.env.FORCE_COLOR == null) {
  process.env.FORCE_COLOR = '1'
}
const util = require('node:util')
const colors = require('colors')
if (process.env.NO_COLOR == null) colors.enable()
const { consola, createConsola } = require('consola')
const cfonts = require('cfonts')

const SECRET_KEY_PATTERN = /(token|password|secret|mongourl|authorization|cookie)/i
const LEVEL_STYLES = {
  info: { badge: ' INFO ', color: text => colors.bgCyan(colors.black(text)), text: text => colors.cyan(text), stream: () => process.stdout },
  ready: { badge: ' READY ', color: text => colors.bgGreen(colors.black(text)), text: text => colors.green(text), stream: () => process.stdout },
  success: { badge: '  OK  ', color: text => colors.bgGreen(colors.black(text)), text: text => colors.green(text), stream: () => process.stdout },
  warn: { badge: ' WARN ', color: text => colors.bgYellow(colors.black(text)), text: text => colors.yellow(text), stream: () => process.stderr },
  error: { badge: ' ERR  ', color: text => colors.bgRed(colors.white(text)), text: text => colors.red(text), stream: () => process.stderr },
}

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
  const useColors = process.env.NO_COLOR == null
  const customPrinter = baseConsola !== consola

  function scope(tag) {
    return tag ? baseConsola.withTag(String(tag)) : baseConsola
  }

  function formatPrettyMessage(raw) {
    const text = String(raw || '')
    if (!useColors) return text
    return text
      .replace(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/, m => colors.bold(colors.white(m)))
      .replace(/\s->\s(\d{3})\b/, (_, code) => {
        const num = Number(code)
        const styled = num >= 500 ? colors.bold(colors.red(code)) : num >= 400 ? colors.bold(colors.yellow(code)) : colors.bold(colors.green(code))
        return ` ${colors.gray('->')} ${styled}`
      })
  }

  function formatMeta(args) {
    if (!args.length) return ''
    return args.map(item => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const parts = Object.entries(item)
          .filter(([, value]) => value !== undefined)
          .map(([k, v]) => {
            const valStr = typeof v === 'object' && v !== null ? util.inspect(v, { depth: 2, colors: useColors, breakLength: Infinity }) : String(v)
            const coloredVal = k === 'durationMs' && Number(v) >= 500 ? colors.yellow(`${valStr}ms`)
              : k === 'durationMs' ? colors.dim(`${valStr}ms`)
              : useColors ? colors.gray(valStr) : valStr
            return `${useColors ? colors.dim(k + '=') : k + '='}${coloredVal}`
          })
        return parts.join(' ')
      }
      return util.inspect(item, { depth: 3, colors: useColors, breakLength: Infinity })
    }).filter(Boolean).join(' ')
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
    let resolvedMessage = message
    let resolvedArgs = args
    if (message && typeof message === 'object' && !Array.isArray(message)) {
      if (typeof args[0] === 'string') {
        resolvedMessage = args[0]
        resolvedArgs = [message, ...args.slice(1)]
      } else {
        resolvedMessage = ''
        resolvedArgs = [message, ...args]
      }
    }
    if (format === 'json') {
      return emitJson(level, tag, resolvedMessage, resolvedArgs)
    }
    const safeArgs = resolvedArgs.map(arg => redactSecrets(arg))
    if (customPrinter) {
      const target = scope(tag || baseContext.tag)
      const fn = typeof target[level] === 'function' ? target[level].bind(target) : target.info.bind(target)
      return fn(resolvedMessage, ...safeArgs)
    }
    const style = LEVEL_STYLES[level] || LEVEL_STYLES.info
    const resolvedTag = tag || baseContext.tag || 'OBEY'
    const ts = new Date().toISOString().slice(11, 19)
    const timePrefix = useColors ? colors.gray(ts) : ts
    const tagPrefix = useColors ? colors.bold(colors.magenta(`[${resolvedTag}]`)) : `[${resolvedTag}]`
    const badge = useColors ? style.color(style.badge) : `[${level.toUpperCase()}]`
    const reqPart = baseContext.requestId ? (useColors ? colors.dim(`#${baseContext.requestId}`) : `#${baseContext.requestId}`) : ''
    const metaPart = formatMeta(safeArgs)
    const line = [timePrefix, badge, tagPrefix, reqPart, formatPrettyMessage(resolvedMessage), metaPart].filter(Boolean).join(' ')
    style.stream().write(`${line}\n`)
    return line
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
    const printer = customPrinter ? baseConsola : createConsola({ fancy: true })
    printer.box(useColors ? colors.bold(colors.cyan(subtitle)) : subtitle)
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
