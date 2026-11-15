if (process.env.NO_COLOR == null && process.env.FORCE_COLOR == null) {
  process.env.FORCE_COLOR = '1'
}
require('dotenv').config()
require('./services/config/global').initializeGlobalConfiguration()
const colors = require('colors')
if (process.env.NO_COLOR == null) colors.enable()
const fs = require('fs')
const mongoose = require('mongoose')

const { config, getPublicFeatures } = require('./config')
const emojis = require('./services/assets/legacy')
const { createDiscordClient } = require('./bot/client')
const { createShutdown } = require('./bot/shutdown')

// ─── Client ───────────────────────────────────────────────────────────────────

const client = createDiscordClient()

// ─── Config ───────────────────────────────────────────────────────────────────

client.config        = config
client.features      = getPublicFeatures()
client.emojis_       = emojis

// ─── Services ─────────────────────────────────────────────────────────────────

require('./services/loader').initServices(client)

// ─── Languages ────────────────────────────────────────────────────────────────

const { prepareLegacyCatalog } = require('./services/i18n/legacy')
const legacyEnglish = require('./languages/en.json')
client.presentation = require('./services/presentation/modules')
client.emojiAssets = require('./services/assets/system')
client.la = {}
for (const lang of fs.readdirSync('./languages').filter(f => f.endsWith('.json'))) {
  client.la[lang.replace('.json', '')] = prepareLegacyCatalog(legacyEnglish, require('./languages/' + lang))
}
Object.freeze(client.la)

// ─── MongoDB ──────────────────────────────────────────────────────────────────

const MONGO_URL = process.env.MONGO_URL || process.env.mongourl || config.mongourl
if (!MONGO_URL) { console.error('[DB] MONGO_URL no configurado'.red); process.exit(1) }

mongoose.connect(MONGO_URL).then(() => {
  console.log('[DB] MongoDB conectado'.green)
}).catch(e => {
  console.error('[DB] Error conectando MongoDB:'.red, e.message)
  process.exit(1)
})

// ─── NyxLink (audio y nodos Lavalink / NodeLink) ─────────────────────────────

require('./services/music/nodes/runtime').initializeNodes(client, config)

// ─── Core Bot & Database ──────────────────────────────────────────────────────

for (const [label, load] of [
  ['commands', () => require('./bot/commands')(client)],
  ['database', () => require('./database/load')(client)],
  ['events', () => require('./bot/events')(client)],
  ['slash', () => require('./bot/slash')(client)],
  ['music', () => require('./services/music/index')(client)],
  ['assets', () => require('./services/assets/lifecycle').registerAssetLifecycle(client)],
  ['cards', () => require('./services/cards/runtime')(client)],
  ['jobs', () => require('./services/jobs/register')(client)],
  ['architect', () => require('./services/architect/register')(client)],
  ['logger', () => require('./services/logs/register')(client)],
  ['configuration', () => require('./services/config/index')(client)],
  ['owner-notifications', () => require('./bot/owner/notifications')(client)],
  ['utilities', () => {
    client.helpService = require('./bot/runtime/help').helpService(client)
    client.modules ||= require('./bot/runtime/features').createModuleRegistry()
    client.modules.register({
      id: 'utilities', version: '1.0.0', defaults: { helpVisibility: 'available', ephemeralDefault: true },
      permissions: { read: 'current-guild-member', configure: 'ManageGuild' },
      commands: { prefix: ['help'], slash: ['info.help'] }, interactions: ['hm_select', 'hm_home', 'hm_prev', 'hm_next', 'hm_categories_prev', 'hm_categories_next'],
      events: { consumed: ['interactionCreate', 'messageCreate'], emitted: [] }, jobs: [],
      api: ['GET /help/:guildId', 'GET /api/help/:guildId', 'GET /api/help/:guildId/channels'], realtime: { emitted: [], consumed: [] }, dependencies: ['discord.js'],
      capabilities: { contextualHelp: 'available', guildPreferences: 'pending', commandToggles: 'pending' },
    }, client.helpService)
  }],
]) {
  try {
    Promise.resolve(load()).catch(error => console.error(`[Boot] ${label}: ${error.message}`))
  } catch (e) {
    console.warn(`[Boot] ${label}: ${e.message}`)
  }
}

// ─── Features ─────────────────────────────────────────────────────────────────

const features = [
  'anti_nuke','antidiscord','antilinks','anticaps','antispam',
  'blacklist','keyword','antimention','autobackup','apply','ticket',
  'ticketevent','roster','joinvc','boostlog','welcome','leave',
  'ghost_ping_detector','antiselfbot','jointocreate','reactionrole',
  'ranking','timedmessages','membercount','autoembed','suggest',
  'validcode','dailyfact','aichat','mute','automeme','counter',
  'extraevents','giveaway','invitetracking','birthdayScheduler',
]

for (const name of features) {
  try {
    const initialize = require('./bot/features/' + name)
    const initialized = require('./bot/runtime/features').registerFeature(client, name, initialize)
    Promise.resolve(initialized).catch(error => console.error('[Feature] ' + name + ': ' + error.message))
  }
  catch (e) { console.warn('[Feature] ' + name + ': ' + e.message) }
}

for (const name of ['livelog','youtube']) {
  try { require('./social_log/' + name)(client) } catch {}
}

// ─── Login ────────────────────────────────────────────────────────────────────

const token = process.env.token || process.env.BOT_TOKEN || config.token
if (!token) { console.error('[Bot] BOT_TOKEN no configurado'.red); process.exit(1) }

client.once('dbReady', () => {
  require('./api/server')(client).catch(error => console.warn('[API/Web] Error:', error.message))

})
client.login(token).catch(error => { console.error('[Bot] Login failed:', error.message); process.exitCode = 1 })
const shutdown = createShutdown({
  client,
  mongoose,
  stopSetupOperations: c => require('./bot/setup/operations').stopSetupOperations(c),
})
client.botRestart = require('./bot/runtime/restart').createBotRestart(client, shutdown)
process.once('SIGTERM', () => shutdown(0))
process.once('SIGINT', () => shutdown(0))

module.exports = client
