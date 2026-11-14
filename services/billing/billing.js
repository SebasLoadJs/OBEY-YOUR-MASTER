'use strict'
const gate = require('./gate')

/**
 * Inicializa el servicio de planes y licencias en `client.billing`.
 */
function initBillingService(client) {
  const api = {
    isBillingEnabled: (targetClient = client) => gate.isBillingEnabled(targetClient),
    getGuildPlan: (guildId, targetClient = client) => gate.getGuildPlan(targetClient, guildId),
    hasFeature: (guildId, featureKey, targetClient = client) => gate.hasFeature(targetClient, guildId, featureKey),
    getFeatureLimit: (guildId, limitKey, targetClient = client) => gate.getFeatureLimit(targetClient, guildId, limitKey),
    setGuildPlan: (guildId, data, targetClient = client) => gate.setGuildPlan(targetClient, guildId, data),
    generateLicenseKey: gate.generateLicenseKey,
    loadBillingConfig: gate.loadBillingConfig,
    PLANS: gate.PLANS,
    getTierConfig: gate.getTierConfig,
    listTiers: gate.listTiers,
    isValidTier: gate.isValidTier,
  }

  if (client && typeof client === 'object') {
    client.billing = api
  }

  return api
}

module.exports = { initBillingService, ...gate }
