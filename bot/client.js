'use strict'
const fs = require('node:fs')
const Discord = require('discord.js')
const { discordRestOptions, observeRateLimits } = require('../services/project/rest')

function installSplitMessagePolyfill(djs) {
  if (typeof djs.splitMessage === 'function') return
  function splitMessage(text, { maxLength = 2000, char = '\n', prepend = '', append = '' } = {}) {
    if (text.length <= maxLength) return [text]
    const split = text.split(char)
    const msgs = []
    let cur = prepend
    for (const chunk of split) {
      if ((cur + chunk + append).length > maxLength && cur !== prepend) {
        msgs.push(cur + append)
        cur = prepend
      }
      cur += (cur !== prepend ? char : '') + chunk
    }
    if (cur) msgs.push(cur)
    return msgs.filter(Boolean)
  }
  djs.splitMessage = splitMessage
  djs.Util = { ...(djs.Util || {}), splitMessage }
}

function createDiscordClient() {
  installSplitMessagePolyfill(Discord)

  const client = new Discord.Client({
    intents: [
      Discord.GatewayIntentBits.Guilds,
      Discord.GatewayIntentBits.GuildMembers,
      Discord.GatewayIntentBits.GuildModeration,
      Discord.GatewayIntentBits.GuildEmojisAndStickers,
      Discord.GatewayIntentBits.GuildIntegrations,
      Discord.GatewayIntentBits.GuildWebhooks,
      Discord.GatewayIntentBits.GuildInvites,
      Discord.GatewayIntentBits.GuildVoiceStates,
      Discord.GatewayIntentBits.GuildPresences,
      Discord.GatewayIntentBits.GuildMessages,
      Discord.GatewayIntentBits.GuildMessageReactions,
      Discord.GatewayIntentBits.DirectMessages,
      Discord.GatewayIntentBits.DirectMessageReactions,
      Discord.GatewayIntentBits.MessageContent,
      Discord.GatewayIntentBits.GuildScheduledEvents,
      Discord.GatewayIntentBits.AutoModerationConfiguration,
      Discord.GatewayIntentBits.AutoModerationExecution,
    ],
    partials: [
      Discord.Partials.Message,
      Discord.Partials.Channel,
      Discord.Partials.Reaction,
      Discord.Partials.GuildMember,
      Discord.Partials.User,
      Discord.Partials.ThreadMember,
      Discord.Partials.GuildScheduledEvent,
    ],
    makeCache: Discord.Options.cacheWithLimits({
      ...Discord.Options.DefaultMakeCacheSettings,
      MessageManager: 500,
    }),
    allowedMentions: { parse: ['roles', 'users'], repliedUser: false },
    failIfNotExists: false,
    rest: discordRestOptions({
      onMessageRateLimit: (channelId, retryAfterMs) =>
        require('../services/music/liveupdate').deferProgress(channelId, retryAfterMs),
    }),
  })

  observeRateLimits(client.rest)
  client.setMaxListeners(50)

  client.commands = new Discord.Collection()
  client.slashCommands = new Discord.Collection()
  client.aliases = new Discord.Collection()
  client.cooldowns = new Discord.Collection()
  client.memer = require('../services/media/meme').createMemeService(process.env.IMAGE_SERVICE_URL || 'http://127.0.0.1:3203')
  try {
    client.categories = fs.readdirSync('./commands/')
  } catch {
    client.categories = []
  }

  return client
}

module.exports = { createDiscordClient }
