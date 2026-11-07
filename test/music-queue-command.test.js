const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs'), vm = require('node:vm'), { createRequire } = require('node:module')

const variants = [...['remove', 'move', 'clearqueue'].flatMap(action => [false, true].map(slash => ({ action, slash }))), { action: 'removedupes', slash: false }]
function fixture({ action, slash }, args = action === 'move' ? ['1', '2'] : ['1']) {
  const replies = [], calls = [], guild = { id: 'guild', available: true }
  const actor = { id: 'actor', username: 'Listener' }, bot = { id: 'bot', guild, voice: { channelId: 'voice' } }
  const voice = { id: 'voice', guildId: guild.id, isVoiceBased: () => true, permissionsFor: () => ({ has: () => true }) }
  const text = { id: 'text', guildId: guild.id, permissionsFor: () => ({ has: () => true }) }
  const member = { id: actor.id, guild, user: actor, permissions: { has: () => true }, roles: { cache: new Map() }, voice: { channelId: voice.id, channel: voice } }
  guild.members = { fetch: async () => member, fetchMe: async () => bot }; guild.channels = { fetch: async id => id === voice.id ? voice : text }
  const state = { currentTrack: { title: 'Current' }, queue: [{ title: 'First' }, { title: 'Second' }], voiceChannelId: voice.id, stopRequestEpoch: 0 }
  const client = { user: { id: bot.id }, settings: { get: (_id, key) => key === 'language' ? 'en' : key ? true : {} }, music: { getState: () => state } }
  for (const method of ['remove', 'move', 'clearQueue', 'removeDuplicates']) client.music[method] = async (...input) => {
    const options = input.at(-1)
    if (options?.authorize) await options.authorize()
    calls.push({ method, input })
    return method === 'remove' ? state.queue[0] : method === 'move' ? true : state.queue.length
  }
  const edit = async payload => replies.push(payload)
  const context = { guild, guildId: guild.id, member, user: actor, author: actor, channelId: text.id, channel: text,
    options: { getInteger: name => Number(args[name === 'hasta' ? 1 : 0]) },
    reply: async payload => { replies.push(payload); return { edit } }, deferReply: async () => {}, editReply: edit }
  const file = (slash ? 'slashCommands' : 'commands') + '/Music/' + (!slash && action === 'remove' ? 'removetrack' : action)
  return { client, context, state, member, replies, calls, run: () => require('../' + file).run(client, context, args) }
}

test('queue adapters share confirmed operations and capture selected native views', async () => {
  for (const variant of variants) {
    const f = fixture(variant); await f.run()
    assert.equal(f.calls.length, 1)
    const options = f.calls[0].input.at(-1)
    assert.equal(typeof options.authorize, 'function')
    assert.deepEqual(options.expected, ['clearqueue', 'removedupes'].includes(variant.action) ? [] : variant.action === 'remove' ? [f.state.queue[0]] : f.state.queue)
    assert.notEqual(f.replies.at(-1).embeds[0].toJSON().color, 0xED4245)
  }
})

test('prefix queue edits reject malformed whole positions before execution', async () => {
  for (const action of ['remove', 'move']) for (const value of ['1abc', '1.5', '-1', '1e2']) {
    const f = fixture({ action, slash: false }, action === 'move' ? [value, '2'] : [value]); await f.run()
    assert.equal(f.calls.length, 0)
  }
})

test('queue adapters hide failures and never turn a missing result into success', async () => {
  for (const variant of variants) for (const rejects of [false, true]) {
    const f = fixture(variant)
    const method = variant.action === 'clearqueue' ? 'clearQueue' : variant.action === 'removedupes' ? 'removeDuplicates' : variant.action
    f.client.music[method] = async () => { if (rejects) throw Error('private credential=secret') }
    await f.run()
    assert.match(f.replies.at(-1).embeds[0].toJSON().description, /could not confirm/i)
    assert.doesNotMatch(JSON.stringify(f.replies), /private|credential|secret/)
  }
})

test('clearqueue waits for its returned count and accepts an already empty queue', async () => {
  for (const slash of [false, true]) {
    const f = fixture({ action: 'clearqueue', slash }); let release
    f.client.music.clearQueue = () => new Promise(resolve => { release = resolve })
    const pending = f.run(); await new Promise(resolve => setImmediate(resolve))
    const premature = f.replies.some(reply => reply.embeds?.length)
    release(0); await pending
    assert.equal(premature, false)
    assert.match(f.replies.at(-1).embeds[0].toJSON().description, /already empty/i)
  }
})

test('removedupes awaits its count before confirming deduplication', async () => {
  const f = fixture({ action: 'removedupes', slash: false }); let release
  f.client.music.removeDuplicates = () => new Promise(resolve => { release = resolve })
  const pending = f.run(); await new Promise(resolve => setImmediate(resolve))
  const premature = f.replies.some(reply => reply.embeds?.length)
  release(2); await pending
  assert.equal(premature, false)
  assert.match(f.replies.at(-1).embeds[0].toJSON().description, /2.*duplicate/i)
})

test('removedupes reports a zero count without inventing removed tracks', async () => {
  const f = fixture({ action: 'removedupes', slash: false }); f.state.queue = []
  await f.run()
  assert.match(f.replies.at(-1).embeds[0].toJSON().description, /no duplicate/i)
})

test('deduplication rechecks canonical and alias restrictions', async () => {
  for (const policy of ['removedupes', 'dedup']) {
    const f = fixture({ action: 'removedupes', slash: false }); f.member.permissions.has = () => false
    f.client.settings.get = (_id, key) => key === 'language' ? 'en' : key ? true : { djonlycmds: [policy], djroles: [] }
    await f.run(); assert.equal(f.calls.length, 0)
  }
})

test('Stop during command acknowledgement prevents every queue edit', async () => {
  for (const variant of variants) {
    const f = fixture(variant); let release
    if (variant.slash) f.context.deferReply = () => new Promise(resolve => { release = resolve })
    else f.context.reply = () => new Promise(resolve => { release = () => resolve({ edit: async payload => f.replies.push(payload) }) })
    const pending = f.run(); f.state.stopRequestEpoch++; release(); await pending
    assert.equal(f.calls.length, 0)
  }
})

test('remove honors both canonical and slash policy names after fetching the member', async () => {
  for (const slash of [false, true]) for (const policy of ['remove', 'removetrack']) {
    const f = fixture({ action: 'remove', slash })
    f.member.permissions.has = () => false
    f.client.settings.get = (_id, key) => key === 'language' ? 'en' : key ? true : { djonlycmds: [policy], djroles: [] }
    await f.run(); assert.equal(f.calls.length, 0)
  }
})

function routeFixture() {
  const file = require.resolve('../dashboard/index.js'), source = fs.readFileSync(file, 'utf8')
  const start = source.indexOf("  app.post('/api/player/:guildId/action'"), end = source.indexOf("  app.get('/api/player/:guildId/top-tracks'", start)
  assert.ok(start >= 0 && end > start)
  let handler, failure, finish
  const valid = value => Number.isSafeInteger(value) && value > 0 && value < 3
  const client = { settings: { get: () => 'en' }, guilds: { cache: new Map([['guild', {}]]) }, music: {
    getPublicState: () => ({}), remove: async (_id, value) => { if (failure) throw failure; if (!valid(value)) throw Object.assign(Error('invalid'), { code: 'music_queue_invalid' }); return {} },
    pause: async () => { throw Error('private backend password=secret') },
    move: async (_id, from, to) => { if (failure) throw failure; if (![from, to].every(valid)) throw Object.assign(Error('invalid'), { code: 'music_queue_invalid' }); return true },
    clearQueue: () => new Promise(resolve => { finish = resolve }),
  } }
  const auth = () => {}, permissions = () => {}
  vm.runInNewContext(source.slice(start, end), { client, require: createRequire(file), canManageGuild: () => true,
    requireAuth: auth, requireFreshGuildPermissions: permissions, app: { post: (_path, a, b, callback) => { assert.equal(a, auth); assert.equal(b, permissions); handler = callback } } })
  return { fail: error => { failure = error }, finish: () => finish(2), request: async (action, value) => {
    let body; await handler({ params: { guildId: 'guild' }, session: { user: {} }, body: { action, value } }, { json: result => { body = result } }); return body
  } }
}

test('HTTP queue edits validate whole positions and redact private errors', async () => {
  const f = routeFixture()
  assert.equal((await f.request('remove', '1abc')).ok, false)
  assert.equal((await f.request('move', { from: '1', to: '2abc' })).ok, false)
  assert.equal((await f.request('move', { from: '1', to: '2' })).ok, true)
  f.fail(Error('private credential=secret'))
  for (const action of ['remove', 'move']) assert.doesNotMatch(JSON.stringify(await f.request(action, action === 'remove' ? 1 : { from: 1, to: 2 })), /private|credential|secret/)
})

test('HTTP player controls do not expose private backend exceptions', async () => {
  const response = await routeFixture().request('pause')
  assert.equal(response.ok, false)
  assert.doesNotMatch(JSON.stringify(response), /private|password|secret/)
})

test('HTTP add never returns a private provider exception', async () => {
  const file = require.resolve('../dashboard/index.js'), source = fs.readFileSync(file, 'utf8')
  const start = source.indexOf("  app.post('/api/player/:guildId/add'")
  const end = source.indexOf('  // ─── Socket.IO', start)
  assert.ok(start >= 0 && end > start)
  let handler
  const client = { guilds: { cache: new Map([['guild', { channels: { cache: new Map() }, systemChannelId: 'text' }]]) },
    music: { getState: () => ({ voiceChannelId: 'voice', textChannelId: 'text' }), play: async () => { throw Error('private provider token=secret') } } }
  vm.runInNewContext(source.slice(start, end), { client, canManageGuild: () => true, requireAuth: () => {}, requireFreshGuildPermissions: () => {},
    app: { post: (_path, _auth, _permissions, callback) => { handler = callback } } })
  let response
  await handler({ params: { guildId: 'guild' }, session: { user: { username: 'Tester' } }, body: { uri: 'https://example.com/song' } },
    { json: data => { response = data } })
  assert.equal(response.ok, false)
  assert.doesNotMatch(JSON.stringify(response), /private|provider|token=|secret/)
})

test('HTTP queue pages preserve positions and deny access before reading tracks', () => {
  const file = require.resolve('../dashboard/index.js'), source = fs.readFileSync(file, 'utf8')
  const start = source.indexOf("  app.get('/api/player/:guildId/queue'")
  const end = source.indexOf("  app.post('/api/player/:guildId/action'", start)
  assert.ok(start >= 0 && end > start)
  let handler, allowed = true, reads = 0
  const state = { revision: 7, queue: Array.from({ length: 151 }, (_, index) => ({ info: { title: `Track ${index + 1}`, author: 'Artist', uri: `https://example.com/${index + 1}` } })) }
  const auth = () => {}, permissions = () => {}
  vm.runInNewContext(source.slice(start, end), { require: createRequire(file), canManageGuild: () => allowed,
    requireAuth: auth, requireFreshGuildPermissions: permissions,
    client: { music: { getState: () => { reads++; return state } } },
    app: { get: (_route, a, b, callback) => { assert.equal(a, auth); assert.equal(b, permissions); handler = callback } } })
  const invoke = query => {
    let code = 200, body
    handler({ params: { guildId: 'guild' }, session: { user: {} }, query }, { status: value => { code = value; return { json: value => { body = value } } }, json: value => { body = value } })
    return { code, body }
  }
  assert.equal(invoke({ offset: '50', limit: '50' }).body.tracks[0].pos, 51)
  assert.equal(invoke({ offset: '150', limit: '50' }).body.tracks[0].pos, 151)
  assert.equal(invoke({ offset: '1.5' }).code, 400)
  allowed = false
  const before = reads
  assert.equal(invoke({ offset: '0' }).code, 403)
  assert.equal(reads, before)
})

test('HTTP clearqueue responds only after the serialized mutation completes', async () => {
  const f = routeFixture(); let completed = false
  const pending = f.request('clearqueue').then(body => { completed = true; return body })
  await new Promise(resolve => setImmediate(resolve))
  const premature = completed; f.finish()
  assert.equal((await pending).ok, true)
  assert.equal(premature, false)
})
