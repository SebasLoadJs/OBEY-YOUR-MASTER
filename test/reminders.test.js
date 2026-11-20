'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { parseReminderDelay, scheduleReminder } = require('../services/jobs/reminders')

test('parseReminderDelay parses valid durations and rejects out-of-range inputs', () => {
  assert.equal(parseReminderDelay('10m'), 600_000)
  assert.equal(parseReminderDelay('2h'), 7_200_000)
  assert.equal(parseReminderDelay('5'), 300_000)
  assert.equal(parseReminderDelay('2s'), null)
  assert.equal(parseReminderDelay('45d'), null)
  assert.equal(parseReminderDelay('abc'), null)
})

test('scheduleReminder falls back to memory mode cleanly when Redis is not configured', async () => {
  const prevRedis = process.env.REDIS_URL
  const prevJobsRedis = process.env.OBEY_JOBS_REDIS_URL
  delete process.env.REDIS_URL
  delete process.env.OBEY_JOBS_REDIS_URL

  const res = await scheduleReminder(null, {
    userId: '123456',
    guildId: '789012',
    channelId: '345678',
    message: 'Revisar cola de OBEY',
    delayMs: 30_000,
  })

  assert.equal(res.mode, 'memory')
  assert.match(res.jobId, /^mem:123456:/)
  assert.ok(res.deliverAt > Date.now())

  if (prevRedis !== undefined) process.env.REDIS_URL = prevRedis
  if (prevJobsRedis !== undefined) process.env.OBEY_JOBS_REDIS_URL = prevJobsRedis
})
