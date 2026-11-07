const assert = require('node:assert/strict')
const test = require('node:test')
const command = require('../slashCommands/Music/shuffle')

function fixture(shuffle) {
  const replies = []
  const client = { music: { shuffle, getState: () => ({ queue: [{ title: 'One' }] }) } }
  const interaction = {
    guild: { id: 'guild' }, member: { voice: { channel: { id: 'voice' } } },
    deferReply: async () => { replies.push('deferred') },
    editReply: async payload => { replies.push(payload) },
  }
  return { client, interaction, replies }
}

test('slash shuffle reports a rejected operation after deferring', async () => {
  const ctx = fixture(async () => { throw Error('private node token=secret') })
  await command.run(ctx.client, ctx.interaction)
  assert.equal(ctx.replies[0], 'deferred')
  assert.equal(ctx.replies.length, 2)
  assert.doesNotMatch(JSON.stringify(ctx.replies), /secret/)
  assert.equal(ctx.replies[1].embeds[0].toJSON().color, 0xED4245)
})

test('slash shuffle accepts only a confirmed boolean state', async () => {
  const ctx = fixture(async () => undefined)
  await command.run(ctx.client, ctx.interaction)
  assert.equal(ctx.replies[1].embeds[0].toJSON().color, 0xED4245)
})
