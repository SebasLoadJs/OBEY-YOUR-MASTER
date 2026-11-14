'use strict'
const { initLogger } = require('./logger')
const { initBillingService } = require('./billing/billing')

/**
 * Cargador central de servicios modernos de OBEY (`services/`).
 */
function initServices(client, options = {}) {
  const logger = initLogger(client)
  if (options.printBanner !== false) {
    logger.printBanner(options.bannerTitle, options.bannerSubtitle)
  }

  const billing = initBillingService(client)
  const services = { logger, billing }

  if (client && typeof client === 'object') {
    client.services = services
  }

  const billingState = billing.isBillingEnabled(client) ? 'enabled' : 'dormant'
  logger.ready('Services', `Núcleo inicializado (logger: ready, billing: ${billingState})`)

  return services
}

module.exports = { initServices }
