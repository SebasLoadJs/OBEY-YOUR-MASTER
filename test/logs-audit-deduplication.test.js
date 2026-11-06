const assert = require('node:assert/strict')
const test = require('node:test')
const { createAuditDeduplication } = require('../handlers/logs/deduplication')
const { createLogService } = require('../handlers/logs/service')

const ID = '111111111111111111'
const AUDIT = '333333333333333333'

test('audit deduplication prevents pending and recently delivered duplicate entries', () => {
  let now = 100
  const audit = createAuditDeduplication(() => now, { ttlMs: 5000, limit: 3 })
  const event = { guildId: ID, auditEntryId: AUDIT, category: 'moderation', kind: 'banned' }
  const token = audit.begin(event)
  assert.equal(typeof token, 'string')
  assert.equal(audit.begin(event), false)
  audit.finish(token, true)
  assert.equal(audit.begin(event), false)
  now += 5001
  assert.equal(typeof audit.begin(event), 'string')
})

test('unsent audit entries remain retryable and tenant/event identity is isolated', () => {
  const audit = createAuditDeduplication()
  const event = { guildId: ID, auditEntryId: AUDIT, category: 'moderation', kind: 'kicked' }
  const token = audit.begin(event)
  audit.finish(token, false)
  assert.equal(typeof audit.begin(event), 'string')
  assert.equal(typeof audit.begin({ ...event, kind: 'banned' }), 'string')
  assert.equal(typeof audit.begin({ ...event, guildId: '222222222222222222' }), 'string')
  assert.equal(audit.begin({ ...event, auditEntryId: 'bad' }), null)
  audit.forget(ID)
  assert.equal(typeof audit.begin(event), 'string')
})

function fixture() {
  let clock = Date.now(), sends = 0, failSend = false
  const channel = { id: '222222222222222222', guildId: ID, type: 0,
    permissionsFor: () => ({ has: () => true }),
    async send() { sends++; if (failSend) throw Error('private delivery error'); return { id: '444444444444444444' } } }
  const guild = { id: ID, name: 'Test guild', available: true, members: { me: {} },
    channels: { fetch: async () => channel } }
  const settings = { logChannels: { moderation: channel.id }, logger: {} }
  const client = { _dbReady: true, isReady: () => true,
    guilds: { cache: new Map([[ID, guild]]) },
    settings: { get: (_id, key) => key === 'language' ? 'es' : settings } }
  const logs = createLogService(client, { write: () => {}, now: () => clock })
  const event = { guildId: ID, auditEntryId: AUDIT, category: 'moderation', kind: 'banned', origin: 'audit', fields: [] }
  return { logs, event, sent: () => sends, fail(value) { failSend = value }, advance(ms) { clock += ms } }
}

test('audit logs send only once while concurrent and after confirmation', async () => {
  const { logs, event, sent } = fixture()
  const pending = logs.emit(event)
  assert.deepEqual(await logs.emit(event), { status: 'skipped', code: 'duplicate_audit' })
  assert.equal((await pending).status, 'sent')
  assert.equal((await logs.emit(event)).code, 'duplicate_audit')
  assert.equal(sent(), 1)
  await logs.stop()
})

test('failed log delivery does not poison audit retry after destination pause', async () => {
  const ctx = fixture()
  ctx.fail(true)
  assert.equal((await ctx.logs.emit(ctx.event)).status, 'failed')
  ctx.fail(false)
  assert.equal((await ctx.logs.emit(ctx.event)).status, 'paused')
  ctx.advance(61000)
  assert.equal((await ctx.logs.emit(ctx.event)).status, 'sent')
  assert.equal(ctx.sent(), 2)
  await ctx.logs.stop()
})
