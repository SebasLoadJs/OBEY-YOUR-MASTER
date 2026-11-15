'use strict'

const EXPIRED_DISCORD_CODES = new Set([10062, 40060, 10008, 10003])
const TRANSIENT_DISCORD_CODES = new Set([10062, 40060, 50001, 50013, 50035, 10008, 10003])

/**
 * Base typed runtime error that supports i18n keys and structured metadata without leaking secrets.
 */
class ObeyError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {{ userMessageKey?: string, details?: Record<string, unknown>, retryable?: boolean, status?: number, cause?: unknown }} [options]
   */
  constructor(code, message, options = {}) {
    super(message)
    this.name = new.target.name
    this.code = String(code || 'internal_error')
    this.userMessageKey = options.userMessageKey || null
    this.details = options.details || null
    this.retryable = Boolean(options.retryable)
    this.status = options.status ?? 500
    if (options.cause !== undefined) this.cause = options.cause
  }
}

class ValidationError extends ObeyError {
  constructor(code = 'validation_error', message = 'Invalid input.', options = {}) {
    super(code, message, { status: 400, ...options })
  }
}

class PermissionError extends ObeyError {
  constructor(code = 'permission_denied', message = 'Missing required permissions.', options = {}) {
    super(code, message, { status: 403, ...options })
  }
}

class PreconditionError extends ObeyError {
  constructor(code = 'precondition_failed', message = 'Execution precondition failed.', options = {}) {
    super(code, message, { status: 412, ...options })
  }
}

class DomainError extends ObeyError {
  constructor(code = 'domain_error', message = 'Operation rejected by domain rules.', options = {}) {
    super(code, message, { status: 422, ...options })
  }
}

class InfrastructureError extends ObeyError {
  constructor(code = 'infrastructure_error', message = 'Upstream service error.', options = {}) {
    super(code, message, { status: 503, retryable: true, ...options })
  }
}

class LifecycleError extends ObeyError {
  constructor(code = 'lifecycle_error', message = 'Lifecycle transition error.', options = {}) {
    super(code, message, { status: 500, ...options })
  }
}

/**
 * Produces a safe, loggable tag object stripping arbitrary dynamic content.
 * @param {unknown} error
 * @returns {{ name: string, code: string }}
 */
function toErrorTag(error) {
  const err = /** @type {{ name?: unknown, code?: unknown }|null|undefined} */ (error)
  const rawName = String(err?.name || '')
  const rawCode = String(err?.code || '')
  return {
    name: /^[\w-]{1,64}$/.test(rawName) ? rawName : 'Error',
    code: /^[\w-]{1,64}$/.test(rawCode) ? rawCode : 'command_failed',
  }
}

/**
 * Detects Discord interaction acknowledgement/expiration errors (10062 / 40060).
 * @param {unknown} error
 * @returns {boolean}
 */
function isExpiredInteractionError(error) {
  const code = Number(/** @type {{ code?: unknown }|null|undefined} */ (error)?.code)
  return EXPIRED_DISCORD_CODES.has(code)
}

/**
 * Detects operational Discord REST errors that must not crash the process.
 * @param {unknown} error
 * @returns {boolean}
 */
function isTransientDiscordError(error) {
  const err = /** @type {{ code?: unknown, name?: unknown }|null|undefined} */ (error)
  const code = Number(err?.code)
  return TRANSIENT_DISCORD_CODES.has(code) || err?.name === 'DiscordAPIError' || err?.name === 'AbortError'
}

module.exports = {
  ObeyError,
  ValidationError,
  PermissionError,
  PreconditionError,
  DomainError,
  InfrastructureError,
  LifecycleError,
  toErrorTag,
  isExpiredInteractionError,
  isTransientDiscordError,
}
