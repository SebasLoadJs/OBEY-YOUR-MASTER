const test = require('node:test')
const assert = require('node:assert/strict')
const { keyFor, withTicketCreation } = require('../handlers/tickets/create-guard')

test('two simultaneous ticket requests cannot start two channel creations', async () => {
  const key = keyFor('guild', 'member', 'system-1')
  let enter, finish
  const reached = new Promise(resolve => { enter = resolve })
  const first = withTicketCreation(key, async () => {
    enter()
    return new Promise(resolve => { finish = resolve })
  })
  await reached
  const second = await withTicketCreation(key, async () => { throw Error('duplicate creation') })
  assert.deepEqual(second, { status: 'pending' })
  finish('channel-1')
  assert.deepEqual(await first, { status: 'completed', value: 'channel-1' })
  assert.deepEqual(await withTicketCreation(key, async () => 'channel-2'), { status: 'completed', value: 'channel-2' })
})

test('ticket creation locks are isolated by guild, user and system', async () => {
  const first = keyFor('g', 'user', 'a')
  let unblock, enter
  const reached = new Promise(resolve => { enter = resolve })
  const ongoing = withTicketCreation(first, async () => {
    enter()
    await new Promise(resolve => { unblock = resolve })
  })
  await reached
  for (const different of [keyFor('other-g', 'user', 'a'), keyFor('g', 'other-user', 'a'), keyFor('g', 'user', 'b')]) {
    assert.equal((await withTicketCreation(different, async () => true)).status, 'completed')
  }
  unblock()
  await ongoing
})

test('failed creation releases its reservation, allowing a legitimate retry', async () => {
  const key = keyFor('g', 'user', 'a')
  await assert.rejects(withTicketCreation(key, async () => { throw Error('Discord REST unavailable') }))
  assert.equal((await withTicketCreation(key, async () => true)).status, 'completed')
})

test('invalid identities cannot reserve a ticket-creation key', () => {
  assert.throws(() => keyFor('', 'u', 'a'))
  assert.throws(() => keyFor('g', null, 'a'))
})
