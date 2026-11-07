const assert = require('node:assert/strict')
const test = require('node:test')

const adapters = [['commands', 'playtop'], ['commands', 'playskip'], ['slashCommands', 'playtop']]
function fixture(transport, command) {
  const replies = [], calls = []
  const guild = { id: 'guild', available: true }
  const voice = { id: 'voice', guildId: guild.id, isVoiceBased: () => true, permissionsFor: () => ({ has: () => true }) }
  const text = { id: 'text', guildId: guild.id, permissionsFor: () => ({ has: () => true }) }
  const actor = { id: 'actor', username: 'Listener' }, bot = { id: 'bot', guild }
  const member = { id: actor.id, guild, user: actor, permissions: { has: () => true }, voice: { channelId: voice.id, channel: voice } }
  guild.members = { fetch: async () => member, fetchMe: async () => bot }
  guild.channels = { fetch: async id => id === voice.id ? voice : text }
  const state = { currentTrack: { info: { title: 'Current' } }, voiceChannelId: voice.id, queue: [], stopRequestEpoch: 0 }
  let release
  const waiting = new Promise(resolve => { release = resolve })
  const client = { user: { id: bot.id }, settings: { get: (_id, key) => key === 'language' ? 'en' : key ? true : { MUSIC: true } }, music: {
    getState: () => state, search: async () => { calls.push('search'); return waiting },
    joinChannel: async () => { calls.push('join') }, enqueue: async () => { calls.push('enqueue') },
    playCollection: async (...args) => { await args[5].authorize(); calls.push({ options: args[5], tracks: args[3], requester: args[4] }); return 1 },
  } }
  const edit = async payload => { replies.push(payload) }
  const context = { guild, guildId: guild.id, member, user: actor, author: actor, channel: text, channelId: text.id,
    options: { getString: () => 'Hello' }, reply: async payload => { replies.push(payload); return { edit } },
    deferReply: async () => {}, editReply: edit }
  const run = () => require(`../${transport}/Music/${command}`).run(client, context, ['Hello'])
  const complete = () => release({ loadType: 'search', tracks: [{ encoded: 'first', info: { title: 'Hello', sourceName: 'spotify' } }, { encoded: 'second', info: { title: 'Other' } }] })
  return { client, context, guild, member, state, replies, calls, run, complete }
}

test('priority adapters search before connecting and use the same confirmed collection operation', async () => {
  for (const [transport, command] of adapters) {
    const f = fixture(transport, command), pending = f.run()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(f.calls, ['search'], `${transport}/${command} must not connect during search`)
    f.complete(); await pending
    const call = f.calls.find(value => typeof value === 'object')
    assert.ok(call)
    assert.equal(call.options.front, true)
    assert.equal(call.options.skip, command === 'playskip')
    assert.equal(call.tracks.length, 1)
    assert.equal(call.requester.id, 'actor')
  }
})

test('Stop during priority lookup prevents every adapter from reconnecting or enqueueing', async () => {
  for (const [transport, command] of adapters) {
    const f = fixture(transport, command), pending = f.run()
    await new Promise(resolve => setImmediate(resolve))
    f.state.stopRequestEpoch++
    f.complete(); await pending
    assert.deepEqual(f.calls, ['search'])
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('priority adapters reject a changed voice membership after their search', async () => {
  for (const [transport, command] of adapters) {
    const f = fixture(transport, command), pending = f.run()
    await new Promise(resolve => setImmediate(resolve))
    f.member.voice.channelId = 'elsewhere'
    f.complete(); await pending
    assert.deepEqual(f.calls, ['search'])
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('priority adapters report backend rejection in English without its private message', async () => {
  for (const [transport, command] of adapters) {
    const f = fixture(transport, command)
    f.client.music.playCollection = async () => { throw Error('private credential=secret') }
    const pending = f.run(); f.complete(); await pending
    const embed = f.replies.at(-1).embeds[0].toJSON()
    assert.equal(embed.color, 0xED4245)
    assert.match(embed.description, /could not confirm/i)
    assert.doesNotMatch(JSON.stringify(f.replies), /credential|private|secret/)
  }
})

test('priority authorization rejects fresh bot permission loss and a disabled module', async () => {
  for (const reason of ['permissions', 'disabled']) {
    const f = fixture('commands', 'playtop')
    if (reason === 'permissions') f.member.voice.channel.permissionsFor = () => ({ has: () => false })
    else {
      const get = f.client.settings.get
      f.client.settings.get = (id, key) => key === 'MUSIC' ? false : get(id, key)
    }
    const pending = f.run(); f.complete(); await pending
    assert.deepEqual(f.calls, ['search'])
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('a rejected empty lookup does not connect voice or announce playback', async () => {
  const f = fixture('commands', 'playskip')
  f.client.music.search = async () => { f.calls.push('search'); return { tracks: [] } }
  await f.run()
  assert.deepEqual(f.calls, ['search'])
  assert.match(f.replies.at(-1).embeds[0].toJSON().description, /No tracks or albums found/)
})

test('Stop while acknowledging the command prevents its search from starting late', async () => {
  const f = fixture('slashCommands', 'playtop')
  let release
  f.context.deferReply = () => new Promise(resolve => { release = resolve })
  const pending = f.run()
  f.state.stopRequestEpoch++
  release(); f.complete(); await pending
  assert.deepEqual(f.calls, [])
})
