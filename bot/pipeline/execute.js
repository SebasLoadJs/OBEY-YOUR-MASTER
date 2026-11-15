'use strict'

const { ensureAcknowledged } = require('./acknowledgment')
const { evaluatePermissions } = require('./permissions')
const { defaultCooldownStore } = require('./cooldown')
const { resolveExecutionLocale } = require('./localization')
const { validateInvocationInput } = require('./validation')
const { presentPipelineError } = require('./presentation')
const { recordExecutionTelemetry } = require('./telemetry')
const { isExpiredInteractionError, ObeyError } = require('../core/errors')

/**
 * Unified Execution Pipeline for Commands and Component Interactions.
 * Order (safe-by-default):
 *   1. Localization resolution
 *   2. Optional immediate deferral if descriptor.deferFirst === true (slow pre-checks)
 *   3. Permissions & Preconditions (BEFORE cooldown consumption)
 *   4. Input resolution & Zod validation
 *   5. Cooldown check (never consumed on denial/validation error)
 *   6. Auto-acknowledgement (when descriptor.ack is set and not already deferred)
 *   7. Consume cooldown + invoke handler(ctx, validatedInput)
 *   8. Error boundary presentation + Telemetry recording
 *
 * @param {any} ctx
 * @param {any} descriptor
 * @param {(ctx: any, input: Record<string, unknown>) => Promise<unknown> | unknown} handler
 * @param {{ cooldownStore?: any, extraPreconditions?: Map<string, Function>, renderError?: Function }} [pipelineOpts]
 */
async function executePipeline(ctx, descriptor = {}, handler, pipelineOpts = {}) {
  const startedAt = performance.now()
  const commandName = descriptor.name || descriptor.id || 'unknown'
  const cooldownStore = pipelineOpts.cooldownStore || defaultCooldownStore
  const renderError = pipelineOpts.renderError || presentPipelineError
  const locale = resolveExecutionLocale(ctx)

  const enrichedCtx = ctx?.locale === locale ? ctx : Object.freeze({ ...ctx, locale })

  try {
    if (descriptor.deferFirst && descriptor.ack) {
      await ensureAcknowledged(enrichedCtx, descriptor.ack)
    }

    const permResult = await evaluatePermissions(
      enrichedCtx,
      descriptor,
      pipelineOpts.extraPreconditions || null
    )
    if (!permResult.ok) {
      await renderError(enrichedCtx, permResult.error)
      const telemetry = recordExecutionTelemetry(enrichedCtx, {
        command: commandName,
        transport: enrichedCtx.transport,
        outcome: 'rejected',
        durationMs: performance.now() - startedAt,
        error: permResult.error,
      })
      return { ok: false, stage: 'permissions', error: permResult.error, telemetry }
    }

    const validationResult = await validateInvocationInput(enrichedCtx, descriptor)
    if (!validationResult.ok) {
      await renderError(enrichedCtx, validationResult.error)
      const telemetry = recordExecutionTelemetry(enrichedCtx, {
        command: commandName,
        transport: enrichedCtx.transport,
        outcome: 'rejected',
        durationMs: performance.now() - startedAt,
        error: validationResult.error,
      })
      return { ok: false, stage: 'validation', error: validationResult.error, telemetry }
    }

    const cooldownCheck = cooldownStore.check(enrichedCtx, descriptor)
    if (!cooldownCheck.ok) {
      await renderError(enrichedCtx, cooldownCheck.error)
      const telemetry = recordExecutionTelemetry(enrichedCtx, {
        command: commandName,
        transport: enrichedCtx.transport,
        outcome: 'rejected',
        durationMs: performance.now() - startedAt,
        error: cooldownCheck.error,
      })
      return { ok: false, stage: 'cooldown', error: cooldownCheck.error, telemetry }
    }

    if (!descriptor.deferFirst && descriptor.ack && descriptor.ack !== 'none') {
      await ensureAcknowledged(enrichedCtx, descriptor.ack)
    }

    if (cooldownCheck.cooldownMs > 0) {
      cooldownStore.consume(cooldownCheck.key, cooldownCheck.cooldownMs)
    }

    const result = await handler(enrichedCtx, validationResult.value)
    const telemetry = recordExecutionTelemetry(enrichedCtx, {
      command: commandName,
      transport: enrichedCtx.transport,
      outcome: 'ok',
      durationMs: performance.now() - startedAt,
    })
    return { ok: true, result, telemetry }
  } catch (error) {
    if (isExpiredInteractionError(error)) {
      const telemetry = recordExecutionTelemetry(enrichedCtx, {
        command: commandName,
        transport: enrichedCtx.transport,
        outcome: 'rejected',
        durationMs: performance.now() - startedAt,
        error,
      })
      return { ok: false, stage: 'expired', error, telemetry }
    }

    const outcome = error instanceof ObeyError && error.status < 500 ? 'rejected' : 'error'
    await renderError(enrichedCtx, error)
    const telemetry = recordExecutionTelemetry(enrichedCtx, {
      command: commandName,
      transport: enrichedCtx.transport,
      outcome,
      durationMs: performance.now() - startedAt,
      error,
    })
    return { ok: false, stage: 'execute', error, telemetry }
  }
}

module.exports = {
  executePipeline,
}
