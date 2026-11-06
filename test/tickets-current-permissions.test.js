const assert = require('node:assert/strict')
const test = require('node:test')
const { PermissionFlagsBits } = require('discord.js')
const { createTicketService } = require('../handlers/tickets/service')

function fixture({ cachedStaff = true, freshStaff = true, botAllowed = true, actorIsOwner = false } = {}) {
  const guildId = '111111111111111111', channelId = '222222222222222222'
  const actorId = '333333333333333333', ownerId = actorIsOwner ? actorId : '444444444444444444'
  const record = { guildId, channelId, userId: ownerId, status: 'open', claimedBy: null,
    async save() { return this } }
  const model = { async findOne() { return record }, async findOneAndUpdate(query, update) {
    if (record.status !== 'open' || record.claimedBy !== null) return null
    Object.assign(record, update.$set)
    return record
  } }
  const actor = { id: actorId, permissions: { has: flag => flag === PermissionFlagsBits.ManageChannels && freshStaff } }
  const bot = { id: '555555555555555555' }
  let edited = 0
  const channel = { permissionOverwrites: { cache: new Map(), async edit() { edited++ }, async delete() { edited++ } },
    permissionsFor(member) {
      return { has: flag => member === bot && flag === PermissionFlagsBits.ManageChannels && botAllowed }
    } }
  const guild = { id: guildId, members: { async fetch({ user, force }) {
    assert.equal(force, true)
    if (user === actorId) return actor
    return { id: user, permissions: { has: () => false } }
  }, async fetchMe({ force }) { assert.equal(force, true); return bot } } }
  const interaction = { guild, channel, channelId, user: { id: actorId },
    // Cached member/app permissions are intentionally contradictory in tests.
    member: { permissions: { has: () => cachedStaff } },
    appPermissions: { has: () => true } }
  const client = {}
  return { service: createTicketService(model), client, interaction, record, edited: () => edited, model }
}

test('ticket claim ignores a stale cached staff grant and checks fresh guild permissions', async () => {
  const ctx = fixture({ cachedStaff: true, freshStaff: false })
  await assert.rejects(ctx.service.perform(ctx.client, ctx.interaction, 'claim'),
    error => error.code === 'permission')
  assert.equal(ctx.record.claimedBy, null)
})

test('ticket claim accepts a current grant even when cached data says no', async () => {
  const ctx = fixture({ cachedStaff: false, freshStaff: true })
  const result = await ctx.service.perform(ctx.client, ctx.interaction, 'claim')
  assert.equal(result.action, 'claim')
  assert.equal(ctx.record.claimedBy, ctx.interaction.user.id)
  assert.equal(ctx.record.status, 'claimed')
})

test('ticket operations reject an obsolete cached bot grant before changing overwrites', async () => {
  const ctx = fixture({ botAllowed: false })
  await assert.rejects(ctx.service.perform(ctx.client, ctx.interaction, 'close'),
    error => error.code === 'botPermission')
  assert.equal(ctx.edited(), 0)
  assert.equal(ctx.record.status, 'open')
})

test('ticket owner can close their ticket without a moderation grant', async () => {
  const ctx = fixture({ actorIsOwner: true, freshStaff: false })
  await ctx.service.perform(ctx.client, ctx.interaction, 'close')
  assert.equal(ctx.record.status, 'closed')
  assert.equal(ctx.edited(), 1)
})

test('a missing current actor member record cannot be replaced by cached permission', async () => {
  const ctx = fixture({ cachedStaff: true })
  ctx.interaction.guild.members.fetch = async () => { throw Error('member not available') }
  await assert.rejects(ctx.service.perform(ctx.client, ctx.interaction, 'claim'),
    error => error.code === 'permission')
  assert.equal(ctx.record.status, 'open')
})
