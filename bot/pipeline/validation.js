'use strict'

const { ValidationError } = require('../core/errors')
const { resolveArgument } = require('../resolvers')

const RESOLVER_KINDS = new Set(['user', 'member', 'channel', 'role', 'duration', 'emoji', 'message', 'attachment'])

/**
 * Extracts raw inputs from Slash options or Prefix positional arguments using command options metadata.
 * Runs Zod schemas and built-in typed resolvers safely without mutating global state.
 * @param {any} ctx
 * @param {any} descriptor
 * @returns {Promise<{ ok: true, value: Record<string, unknown> } | { ok: false, error: ValidationError }>}
 */
async function validateInvocationInput(ctx, descriptor = {}) {
  const specs = Array.isArray(descriptor.options) ? descriptor.options : []
  const rawArgs = Array.isArray(ctx?.args) ? ctx.args : []
  const resolved = {}

  for (let idx = 0; idx < specs.length; idx += 1) {
    const opt = specs[idx]
    if (!opt || !opt.name) continue

    const name = opt.name
    const type = opt.resolver || opt.type || 'string'
    let val = null

    if (RESOLVER_KINDS.has(type)) {
      const prefixToken = ctx?.transport === 'prefix' ? rawArgs[idx] : undefined
      const nativeProvided =
        ctx?.options?.getUser?.(name) ||
        ctx?.options?.getMember?.(name) ||
        ctx?.options?.getChannel?.(name) ||
        ctx?.options?.getRole?.(name) ||
        ctx?.options?.getAttachment?.(name) ||
        ctx?.options?.getString?.(name) ||
        ctx?.options?.getInteger?.(name)

      if (nativeProvided !== null && nativeProvided !== undefined || prefixToken !== undefined || (type === 'attachment' && ctx?.message?.attachments?.size > 0)) {
        const res = await resolveArgument(
          type,
          ctx,
          prefixToken !== undefined ? String(prefixToken) : name,
          { ...(opt.resolverOptions || {}), optionName: prefixToken !== undefined ? name : undefined }
        )
        if (!res.ok) {
          return res
        }
        val = res.value
      }
    } else if (ctx?.transport === 'prefix') {
      const rawToken = opt.rest ? rawArgs.slice(idx).join(' ').trim() : rawArgs[idx]
      if (rawToken !== undefined && rawToken !== '') {
        if (type === 'integer') {
          const n = Number(rawToken)
          if (!Number.isInteger(n)) {
            return {
              ok: false,
              error: new ValidationError('invalid_integer', `La opción '${name}' debe ser un número entero válido.`),
            }
          }
          val = n
        } else if (type === 'number') {
          const n = Number(rawToken)
          if (!Number.isFinite(n)) {
            return {
              ok: false,
              error: new ValidationError('invalid_number', `La opción '${name}' debe ser un número válido.`),
            }
          }
          val = n
        } else if (type === 'boolean') {
          const lower = String(rawToken).toLowerCase()
          if (['true', '1', 'yes', 'si', 'sí', 'on'].includes(lower)) val = true
          else if (['false', '0', 'no', 'off'].includes(lower)) val = false
          else {
            return {
              ok: false,
              error: new ValidationError('invalid_boolean', `La opción '${name}' debe ser booleana (true/false).`),
            }
          }
        } else {
          val = String(rawToken)
        }
      }
    } else {
      if (type === 'integer') val = ctx?.options?.getInteger?.(name) ?? null
      else if (type === 'number') val = ctx?.options?.getNumber?.(name) ?? null
      else if (type === 'boolean') val = ctx?.options?.getBoolean?.(name) ?? null
      else val = ctx?.options?.getString?.(name) ?? null
    }

    if ((val === null || val === undefined || val === '') && opt.defaultValue !== undefined) {
      val = opt.defaultValue
    }

    if (opt.required && (val === null || val === undefined || val === '')) {
      return {
        ok: false,
        error: new ValidationError('missing_required_option', `Falta el argumento requerido '${name}'.`, {
          userMessageKey: 'validation.missingRequiredOption',
          details: { option: name },
        }),
      }
    }

    resolved[name] = val
  }

  if (descriptor.inputSchema && typeof descriptor.inputSchema.safeParse === 'function') {
    const merged = { ...(ctx?.options?.raw || {}), ...resolved }
    const parsed = descriptor.inputSchema.safeParse(merged)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues?.[0]
      return {
        ok: false,
        error: new ValidationError('schema_validation_failed', firstIssue?.message || 'Los parámetros proporcionados no son válidos.', {
          details: { path: firstIssue?.path?.join('.') || null },
        }),
      }
    }
    return { ok: true, value: parsed.data }
  }

  return { ok: true, value: resolved }
}

module.exports = {
  validateInvocationInput,
}
