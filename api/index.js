'use strict'
const { createRequestLogger, securityHeaders, errorHandler } = require('./middleware')
const { registerPublicRoutes } = require('./routes/public')
const { registerNodesRoutes } = require('./routes/nodes')
const { registerHelpRoutes } = require('./routes/help')
const { registerLogsRoutes } = require('./routes/logs')
const { registerWelcomeRoutes } = require('./routes/welcome')
const { registerConfigRoutes } = require('./routes/config')
const { registerCardsRoutes } = require('./routes/cards')
const registerBuilderRoutes = require('./routes/builder')
const { registerModerationRoutes } = require('./routes/moderation')
const { registerTicketsRoutes } = require('./routes/tickets')
const { registerEmbedsRoutes } = require('./routes/embeds')

/**
 * Single entry point to mount all modular API middlewares and route groups.
 * @param {import('express').Express} app
 * @param {object} client
 * @param {object} [deps]
 */
function registerApi(app, client, deps = {}) {
  const logger = client?.logger || deps.logger
  app.use(securityHeaders)
  app.use(createRequestLogger(logger))

  registerPublicRoutes(app, client)

  if (deps.canManageGuild && deps.requireAuth && deps.requireFreshGuildPermissions) {
    registerNodesRoutes(app, client, deps)
    registerHelpRoutes(app, client, deps)
    registerLogsRoutes(app, client, deps)
    registerWelcomeRoutes(app, client, deps)
    registerConfigRoutes(app, client, deps)
    registerCardsRoutes(app, client, deps)
    registerBuilderRoutes(app, client, deps)
    registerModerationRoutes(app, client, deps)
    registerTicketsRoutes(app, client, deps)
    registerEmbedsRoutes(app, client, deps)
  }

  app.use(errorHandler)
}

module.exports = {
  registerApi,
  registerPublicRoutes,
  registerNodesRoutes,
  registerHelpRoutes,
  registerLogsRoutes,
  registerWelcomeRoutes,
  registerConfigRoutes,
  registerCardsRoutes,
  createRequestLogger,
  securityHeaders,
  errorHandler,
}
