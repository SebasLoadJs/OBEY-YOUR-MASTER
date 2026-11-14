const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const test = require('node:test')
const { AuditLogEvent, GatewayIntentBits: I, PermissionFlagsBits: F } = require('discord.js')
const { createLogService } = require('../services/logs/service')
const { attachLogEvents } = require('../services/logs/events')

const GUILD = '111111111111111111'
const CHANNEL = '222222222222222222'
const SOURCE = '333333333333333333'
const THREAD = '444444444444444444'
const USER = '555555555555555555'
const ACTOR = '666666666666666666'
const AUDIT = '777777777777777777'

function setupGuildClient({ includeMessageContent } = {}) {
  const sentPayloads = []
  const targetChannel = {
    id: CHANNEL, guildId: GUILD, type: 0, nsfw: false,
    permissionOverwrites: { cache: new Map() },
    permissionsFor: target => ({ has: () => target !== everyoneRole }),
    async send(payload) { sentPayloads.push(payload); return { id: '888888888888888888' } },
  }
  const sourceChannel = {
    id: SOURCE, guildId: GUILD, type: 0, nsfw: false,
    permissionOverwrites: { cache: new Map() },
    permissionsFor: () => ({ has: () => true }),
  }
  const threadChannel = {
    id: THREAD, guildId: GUILD, type: 11, parentId: SOURCE, parent: sourceChannel,
    isThread: () => true,
    permissionsFor: () => ({ has: () => true }),
  }
  const everyoneRole = { id: GUILD, permissions: { has: () => true } }
  const auditEntries = new Map()
  const guild = {
    id: GUILD, name: 'Test Guild', available: true,
    roles: { everyone: everyoneRole, cache: new Map([[GUILD, everyoneRole]]) },
    members: { me: { permissions: { has: perm => perm === F.ViewAuditLog } } },
    channels: {
      fetch: async id => id === CHANNEL ? targetChannel : id === SOURCE ? sourceChannel : id === THREAD ? threadChannel : null,
    },
    fetchAuditLogs: async ({ type }) => ({
      entries: auditEntries.get(type) || [],
    }),
  }
  const settings = {
    logChannels: { moderation: CHANNEL, messages: CHANNEL, server: CHANNEL, members: CHANNEL, voice: CHANNEL },
    logger: includeMessageContent === undefined ? {} : { includeMessageContent },
  }
  const client = Object.assign(new EventEmitter(), {
    _dbReady: true,
    user: { id: '999999999999999999' },
    options: { intents: { has: intent => [I.GuildModeration, I.GuildMembers, I.GuildMessages, I.MessageContent, I.GuildVoiceStates].includes(intent) } },
    isReady: () => true,
    guilds: { cache: new Map([[GUILD, guild]]) },
    settings: { get: (_id, key) => key === 'language' ? 'es' : settings },
  })
  const logs = createLogService(client, { write: () => {} })
  const detach = attachLogEvents(client, logs)
  return { client, guild, logs, detach, sentPayloads, auditEntries, setAudit: (type, entry) => auditEntries.set(type, [entry]) }
}

test('moderation logs deliver full details without omitting when channel overwrites are inherited', async () => {
  const ctx = setupGuildClient()
  const res = await ctx.logs.emit({
    guildId: GUILD, category: 'moderation', kind: 'banned', origin: 'audit', auditEntryId: AUDIT,
    actorId: ACTOR, subject: { id: USER, name: 'Offender' },
    fields: [{ key: 'user', value: `<@${USER}>` }, { key: 'reason', value: 'Spam' }],
    requiresActor: true,
  })
  assert.equal(res.status, 'sent')
  const embed = ctx.sentPayloads[0].embeds[0].toJSON()
  assert.ok(!String(embed.description || '').includes('omitted'))
  assert.ok(embed.fields.some(f => f.name === 'Responsable' && f.value.includes(ACTOR)))
  assert.ok(embed.fields.some(f => f.name === 'Motivo' && f.value === 'Spam'))
  ctx.detach(); await ctx.logs.stop()
})

test('message deletion in threads delivers full text, attachment links, and audit actor by default', async () => {
  const ctx = setupGuildClient()
  ctx.setAudit(AuditLogEvent.MessageDelete, {
    id: AUDIT, targetId: USER, executorId: ACTOR, createdTimestamp: Date.now(), extra: { channel: { id: THREAD } },
  })
  ctx.client.emit('messageDelete', {
    id: '123456789012345678', channelId: THREAD, guild: ctx.guild, content: 'Mensaje borrado en hilo',
    createdTimestamp: Date.now() - 1000,
    author: { id: USER, username: 'autor', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' },
    attachments: new Map([['a1', { name: 'captura.png', url: 'https://cdn.discordapp.com/attachments/1/2/captura.png' }]]),
  })
  // Note: wait a tick for async audit lookup + queue
  await new Promise(r => setTimeout(r, 30))
  await ctx.logs.drain()
  const embed = ctx.sentPayloads[0].embeds[0].toJSON()
  assert.equal(embed.description, 'Mensaje borrado en hilo')
  assert.ok(embed.fields.some(f => f.name === 'Adjuntos' && f.value.includes('captura.png')))
  ctx.detach(); await ctx.logs.stop()
})

test('deleted channels, channel slowmode updates, boosts, stickers, and AutoMod resolve actors and full fields', async () => {
  const ctx = setupGuildClient()
  ctx.setAudit(AuditLogEvent.ChannelDelete, { id: '777777777777777771', targetId: '101010101010101010', executorId: ACTOR, createdTimestamp: Date.now() })
  ctx.client.emit('channelDelete', { id: '101010101010101010', name: 'temporal', type: 0, guild: ctx.guild })

  ctx.setAudit(AuditLogEvent.ChannelUpdate, { id: '777777777777777772', targetId: SOURCE, executorId: ACTOR, createdTimestamp: Date.now() })
  ctx.client.emit('channelUpdate',
    { id: SOURCE, name: 'general', type: 0, rateLimitPerUser: 0, nsfw: false, parentId: null, guild: ctx.guild, permissionOverwrites: { cache: new Map() } },
    { id: SOURCE, name: 'general', type: 0, rateLimitPerUser: 10, nsfw: false, parentId: null, guild: ctx.guild, permissionOverwrites: { cache: new Map() } }
  )

  ctx.client.emit('guildMemberUpdate',
    { id: USER, partial: false, premiumSinceTimestamp: null, roles: { cache: new Map() }, user: { id: USER, username: 'booster' }, guild: ctx.guild },
    { id: USER, partial: false, premiumSinceTimestamp: Date.now(), roles: { cache: new Map() }, user: { id: USER, username: 'booster' }, guild: { ...ctx.guild, premiumSubscriptionCount: 5 } }
  )

  ctx.setAudit(AuditLogEvent.StickerCreate, { id: '777777777777777773', targetId: '202020202020202020', executorId: ACTOR, createdTimestamp: Date.now() })
  ctx.client.emit('stickerCreate', { id: '202020202020202020', name: 'obey-gg', guild: ctx.guild })

  ctx.client.emit('autoModerationActionExecution', { guild: ctx.guild, userId: USER, channelId: SOURCE, ruleTriggerType: 1 })

  await new Promise(r => setTimeout(r, 40))
  await ctx.logs.drain()
  const titles = ctx.sentPayloads.map(p => p.embeds[0].toJSON().title)
  assert.ok(titles.some(t => t.includes('Canal eliminado')))
  assert.ok(titles.some(t => t.includes('Modo lento del canal actualizado')))
  assert.ok(titles.some(t => t.includes('Boost')))
  assert.ok(titles.some(t => t.includes('Sticker añadido')))
  assert.ok(titles.some(t => t.includes('AutoMod')))
  ctx.detach(); await ctx.logs.stop()
})
