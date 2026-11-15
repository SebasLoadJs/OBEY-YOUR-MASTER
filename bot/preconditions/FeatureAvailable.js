'use strict'

const { InfrastructureError } = require('../core/errors')

/**
 * Checks runtime capability status reported by ModuleStore (rejecting 'unavailable' / 'disabled').
 */
function featureAvailable(ctx, options = {}) {
  const moduleId = options.moduleId
  const capability = options.capability
  const modulesStore = ctx.services?.runtime?.registry?.modules || ctx.client?.runtime?.registry?.modules
  if (!modulesStore || !moduleId) return { ok: true }

  const caps = modulesStore.evaluateCapabilities(moduleId)
  if (!caps) {
    return {
      ok: false,
      error: new InfrastructureError('module_not_registered', `El módulo '${moduleId}' no está registrado en el runtime.`),
    }
  }
  if (capability && (caps[capability] === 'unavailable' || caps[capability] === 'disabled')) {
    return {
      ok: false,
      error: new InfrastructureError('feature_unavailable', `La capacidad '${moduleId}.${capability}' no está disponible (${caps[capability]}).`),
    }
  }
  return { ok: true }
}

module.exports = { name: 'FeatureAvailable', check: featureAvailable }
