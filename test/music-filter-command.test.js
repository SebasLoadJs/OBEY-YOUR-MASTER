const assert = require('node:assert/strict')
const test = require('node:test')
const filterCommand = require('../services/music/commands/filter')

function fixture({ current = true, voice = 'voice', filter = 'none', outcome = 'nightcore' } = {}) {
  const state = { currentTrack: current ? { encoded: 'playing' } : null, voiceChannelId: voice, filter }
  const calls = [], responses = [], reactions = []
  const client = { music: {
    getState: () => state,
    setFilter: async (_, next) => { calls.push(next); if (outcome === 'reject') throw Error('upstream secret=bad'); return outcome === 'auto' ? next === 'off' ? 'none' : next : outcome },
  } }
  const message = { guild: { id: 'guild' }, member: { voice: { channelId: voice } },
    reply: async payload => { responses.push(payload); return payload }, react: async value => { reactions.push(value) } }
  return { state, client, message, calls, responses, reactions }
}

test('prefix filters react only after the service confirms the requested preset', async () => {
  const ctx = fixture({ outcome: 'nightcore' })
  await filterCommand('nightcore')(ctx.client, ctx.message)
  assert.deepEqual(ctx.calls, ['nightcore'])
  assert.equal(ctx.reactions.length, 1)
  assert.equal(ctx.responses.length, 0)
})
test('prefix filters do not show success when the node rejects a filter', async () => {
  const ctx = fixture({ outcome: 'reject' })
  await filterCommand('nightcore')(ctx.client, ctx.message)
  assert.equal(ctx.reactions.length, 0)
  assert.equal(ctx.responses.length, 1)
  assert.doesNotMatch(JSON.stringify(ctx.responses), /secret=bad/)
})
test('prefix filters stop without sending an audio request when the actor is in a different channel', async () => {
  const ctx = fixture()
  ctx.message.member.voice.channelId = 'other'
  await filterCommand('nightcore')(ctx.client, ctx.message)
  assert.equal(ctx.calls.length, 0)
  assert.equal(ctx.reactions.length, 0)
  assert.equal(ctx.responses.length, 1)
})
test('clearfilter reports an ACK only when native audio filter reset is confirmed', async () => {
  const ctx = fixture({ outcome: 'none' })
  await filterCommand('off')(ctx.client, ctx.message)
  assert.deepEqual(ctx.calls, ['off'])
  assert.equal(ctx.reactions.length, 1)
})
