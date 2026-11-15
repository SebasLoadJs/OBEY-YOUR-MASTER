'use strict'

const GuildOnly = require('./GuildOnly')
const OwnerOnly = require('./OwnerOnly')
const UserPermissions = require('./UserPermissions')
const BotPermissions = require('./BotPermissions')
const ModuleEnabled = require('./ModuleEnabled')
const FeatureAvailable = require('./FeatureAvailable')
const { PreconditionError } = require('../core/errors')

const BUILTIN = new Map([
  [GuildOnly.name, GuildOnly.check],
  [OwnerOnly.name, OwnerOnly.check],
  [UserPermissions.name, UserPermissions.check],
  [BotPermissions.name, BotPermissions.check],
  [ModuleEnabled.name, ModuleEnabled.check],
  [FeatureAvailable.name, FeatureAvailable.check],
])

/**
 * Executes an ordered list of preconditions cleanly against an ExecutionContext.
 * @param {any} ctx
 * @param {Array<string | { name: string, options?: Record<string, unknown> } | Function>} refs
 * @param {Map<string, Function>} [extra]
 */
async function runPreconditions(ctx, refs = [], extra = null) {
  for (const ref of refs) {
    let fn = null
    let opts = {}
    if (typeof ref === 'function') {
      fn = ref
    } else if (typeof ref === 'string') {
      fn = extra?.get(ref) || BUILTIN.get(ref) || null
    } else if (ref && typeof ref === 'object') {
      fn = extra?.get(ref.name) || BUILTIN.get(ref.name) || null
      opts = ref.options || {}
    }
    if (!fn) {
      return {
        ok: false,
        error: new PreconditionError('unknown_precondition', `Precondition no registrada: ${String(ref?.name || ref)}`),
      }
    }
    const result = await fn(ctx, opts)
    if (result && result.ok === false) {
      return {
        ok: false,
        error: result.error || new PreconditionError('precondition_failed', 'Precondición no cumplida.'),
      }
    }
  }
  return { ok: true }
}

module.exports = {
  BUILTIN_PRECONDITIONS: BUILTIN,
  runPreconditions,
}
