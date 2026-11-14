'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const Discord = require('discord.js')
const { createDiscordClient } = require('../bot/client')
const { createShutdown } = require('../bot/shutdown')

test('bot/client creates a configured Discord client and installs splitMessage', () => {
  const client = createDiscordClient()
  assert.ok(client instanceof Discord.Client)
  assert.equal(typeof Discord.splitMessage, 'function')
  assert.deepEqual(Discord.splitMessage('hello', { maxLength: 10 }), ['hello'])
  client.destroy()
})

test('bot/shutdown runs cleanup steps in order and exits cleanly', async () => {
  const order = []
  let exited = null
  const fakeClient = {
    stopNodes: () => order.push('nodes'),
    nyxlink: { shutdown: async () => order.push('voice') },
    destroy: () => order.push('gateway'),
  }
  const fakeMongoose = { disconnect: async () => order.push('mongo') }
  const shutdown = createShutdown({
    client: fakeClient,
    mongoose: fakeMongoose,
    processApi: { exit: code => { exited = code } },
  })

  const res = await shutdown(0)
  assert.equal(fakeClient._shuttingDown, true)
  assert.equal(exited, 0)
  assert.equal(res.failed, false)
  assert.deepEqual(order, ['nodes', 'voice', 'gateway', 'mongo'])
})
