const { createSetupSettings } = require('../../bot/setup/settings')
const { createFileSettings } = require('../../bot/setup/files')
const { requireSetupAccess } = require('../../bot/setup/access')
const { globalConfigurationFile } = require('./global')
const { prefixSchema } = require('./schema')

const configFile = globalConfigurationFile('config.json')

function createPrefixSettings(client) {
  return createSetupSettings(client.settings, {
    prefix: { path: 'prefix', default: client.config?.prefix || '!', schema: prefixSchema },
  }, () => Boolean(client._shuttingDown || client._dbReady === false))
}

function createGlobalPrefixSettings(client, context, { file = configFile } = {}) {
  return createFileSettings(client, {
    file,
    fields: { prefix: { default: '!', schema: prefixSchema } },
    async authorize(document) {
      const isOwner = /^\d{17,20}$/.test(context.actorId || '') &&
        Array.isArray(document.ownerIDS) && document.ownerIDS.includes(context.actorId)
      if (!isOwner) throw Object.assign(new Error('setup_denied'), { code: 'setup_denied' })
      try { await requireSetupAccess(client, context) }
      catch (error) {
        const code = ['setup_denied', 'setup_actor_permissions', 'setup_channel_access', 'setup_bot_permissions'].includes(error.message) ? 'setup_denied' : 'setup_unavailable'
        throw Object.assign(new Error(code), { code })
      }
    },
    publish(next) {
      if (file === configFile) require('../../config/config.json').prefix = next.prefix
      if (client.config) client.config.prefix = next.prefix
    },
  })
}

module.exports = { prefixSchema, createPrefixSettings, createGlobalPrefixSettings }
