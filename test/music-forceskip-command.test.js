const assert = require('node:assert/strict')
const test = require('node:test')
const command = require('../commands/Music/forceskip')

function fixture(skip) {
  const replies = []
  const client = { music: { getState: () => ({ currentTrack: { title: 'Current' }, queue: [{ title: 'Next' }] }), skip } }
  const message = { guild: { id: 'guild' }, reply: async payload => { replies.push(payload); return payload } }
  return { client, message, replies }
}

test('forceskip confirms a successful native skip', async () => {
  const ctx = fixture(async () => true)
  await command.run(ctx.client, ctx.message)
  assert.match(ctx.replies[0].embeds[0].toJSON().description, /Next/)
})

test('forceskip reports a rejected native skip without exposing its error', async () => {
  const ctx = fixture(async () => { throw Error('private token=secret') })
  await command.run(ctx.client, ctx.message)
  assert.equal(ctx.replies[0].embeds[0].toJSON().color, 0xED4245)
  assert.doesNotMatch(JSON.stringify(ctx.replies), /secret|Saltada|saltada/)
})

test('forceskip treats a missing acknowledgement as failure', async () => {
  const ctx = fixture(async () => undefined)
  await command.run(ctx.client, ctx.message)
  assert.equal(ctx.replies[0].embeds[0].toJSON().color, 0xED4245)
})
