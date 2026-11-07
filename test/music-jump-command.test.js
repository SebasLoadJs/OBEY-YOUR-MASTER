const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs'), vm = require('node:vm'), { createRequire } = require('node:module')

function fixture(slash = false, value = 2) {
  const replies = [], calls = [], guild = { id: 'guild', available: true }
  const actor = { id: 'actor', username: 'Listener' }, bot = { id: 'bot', guild, voice: { channelId: 'voice' } }
  const channel = { id: 'voice', guildId: guild.id, isVoiceBased: () => true, permissionsFor: () => ({ has: () => true }) }
  const text = { id: 'text', guildId: guild.id, permissionsFor: () => ({ has: () => true }) }
  const member = { id: actor.id, user: actor, guild, permissions: { has: () => true }, voice: { channelId: channel.id, channel } }
  guild.members = { fetch: async () => member, fetchMe: async () => bot }
  guild.channels = { fetch: async id => id === channel.id ? channel : text }
  const state = { currentTrack: { title: 'Current' }, queue: [{ title: 'First' }, { title: 'Second' }, { title: 'Third' }], playbackId: 'playback', voiceChannelId: channel.id, stopRequestEpoch: 0 }
  const client = { user: { id: bot.id }, settings: { get: (_id, key) => key === 'language' ? 'en' : key ? true : {} }, music: { getState: () => state,
    jump: async (id, position, options) => { if (options?.authorize) await options.authorize(); calls.push({ id, position, options }); return true } } }
  const context = { guild, guildId: guild.id, member, user: actor, author: actor, channelId: text.id, channel: text,
    options: { getInteger: () => value }, reply: async payload => { replies.push(payload); return { edit: async next => replies.push(next) } },
    deferReply: async () => {}, editReply: async payload => replies.push(payload) }
  return { client, context, state, member, calls, replies, run: () => require(`../${slash ? 'slashCommands' : 'commands'}/Music/jump`).run(client, context, [String(value)]) }
}

test('jump prefix rejects trailing text, fractions and exponent notation without executing', async () => {
  for (const value of ['2abc', '1.5', '1e2', '-1', '0']) {
    const f = fixture(false, value); await f.run()
    assert.equal(f.calls.length, 0, value)
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('jump adapters bind the selected recording and share the same confirmed engine call', async () => {
  for (const slash of [false, true]) {
    const f = fixture(slash); await f.run()
    assert.equal(f.calls.length, 1)
    assert.equal(f.calls[0].position, 2)
    assert.equal(f.calls[0].options.expected.target, f.state.queue[1])
    assert.equal(f.calls[0].options.expected.track, f.state.currentTrack)
    assert.match(f.replies.at(-1).embeds[0].toJSON().description, /Second/)
  }
})

test('jump adapters hide private errors and reject missing confirmation', async () => {
  for (const slash of [false, true]) for (const reject of [false, true]) {
    const f = fixture(slash)
    f.client.music.jump = async () => { if (reject) throw Error('private token=secret'); return false }
    await f.run()
    const description = f.replies.at(-1).embeds[0].toJSON().description
    assert.match(description, /could not confirm/i)
    assert.doesNotMatch(JSON.stringify(f.replies), /private|token=|secret/)
  }
})

test('Stop while acknowledging jump prevents its late execution', async () => {
  const f = fixture(true); let release
  f.context.deferReply = () => new Promise(resolve => { release = resolve })
  const pending = f.run(); f.state.stopRequestEpoch++; release(); await pending
  assert.equal(f.calls.length, 0)
})

test('jump uses fresh voice membership before applying the control', async () => {
  for (const slash of [false, true]) {
    const f = fixture(slash); f.member.voice.channelId = 'elsewhere'
    await f.run()
    assert.equal(f.calls.length, 0)
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('jump rejects current permission loss and a disabled music module', async () => {
  for (const reason of ['permissions', 'disabled', 'moved_bot']) {
    const f = fixture()
    if (reason === 'permissions') f.member.voice.channel.permissionsFor = () => ({ has: () => false })
    else if (reason === 'disabled') {
      const get = f.client.settings.get
      f.client.settings.get = (id, key) => key === 'MUSIC' ? false : get(id, key)
    } else f.state.voiceChannelId = 'other_voice'
    await f.run()
    assert.equal(f.calls.length, 0)
    assert.equal(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

function httpAction() {
  const file = require.resolve('../dashboard/index.js'), source = fs.readFileSync(file, 'utf8')
  const start = source.indexOf("  app.post('/api/player/:guildId/action'")
  const end = source.indexOf("  app.get('/api/player/:guildId/top-tracks'", start)
  assert.ok(start >= 0 && end > start)
  let handler, calls = [], failure
  const client = { settings: { get: () => 'en' }, guilds: { cache: new Map([['guild', {}]]) }, music: { getPublicState: () => ({}), jump: async (_id, value) => {
    calls.push(value)
    if (failure) throw failure
    if (!Number.isSafeInteger(value) || value < 1 || value > 3) throw Object.assign(Error('invalid'), { code: 'music_jump_invalid' })
    return true
  } } }
  const auth = () => {}, permissions = () => {}
  vm.runInNewContext(source.slice(start, end), { client, require: createRequire(file), canManageGuild: () => true, requireAuth: auth, requireFreshGuildPermissions: permissions,
    app: { post: (_route, a, b, operation) => { assert.equal(a, auth); assert.equal(b, permissions); handler = operation } } })
  return { calls, fail: value => { failure = value }, request: async value => {
    let body; await handler({ params: { guildId: 'guild' }, session: { user: {} }, body: { action: 'jump', value } }, { json: data => { body = data } }); return body
  } }
}

test('HTTP jump rejects malformed positions while preserving valid string integers', async () => {
  const route = httpAction()
  for (const value of ['2abc', '1.5', '1e2', true, null]) assert.equal((await route.request(value)).ok, false)
  assert.equal((await route.request('2')).ok, true)
})

test('HTTP jump errors do not include a private backend exception', async () => {
  const route = httpAction(); route.fail(Error('private token=secret'))
  const response = await route.request(2)
  assert.equal(response.ok, false)
  assert.match(response.error, /could not confirm/i)
  assert.doesNotMatch(JSON.stringify(response), /private|token=|secret/)
})
