'use strict'

const ms = require('ms')
const { z } = require('zod')
const { statusEmbed, badge, highlight } = require('../presentation/discordUi')

const MIN_DELAY_MS = 10_000
const MAX_DELAY_MS = 30 * 24 * 60 * 60 * 1000
const MAX_TIMER_MS = 2_147_483_647

const ReminderPayloadSchema = z.object({
  userId: z.string().min(1),
  guildId: z.string().min(1).nullable().optional(),
  channelId: z.string().min(1),
  message: z.string().trim().min(1).max(500),
  deliverAt: z.number().int().positive(),
})

/**
 * Parses a human duration string (e.g. "10m", "2h", "1d") into bounded milliseconds.
 */
function parseReminderDelay(input) {
  const raw = String(input || '').trim()
  if (!raw) return null
  const parsed = /^\d+$/.test(raw) ? Number(raw) * 60_000 : ms(raw)
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return null
  if (parsed < MIN_DELAY_MS || parsed > MAX_DELAY_MS) return null
  return Math.round(parsed)
}

async function deliverReminder(client, payload) {
  const parsed = ReminderPayloadSchema.safeParse(payload)
  if (!parsed.success || !client) return false
  const { userId, channelId, message } = parsed.data

  const embed = statusEmbed({
    title: '⏰ Recordatorio',
    tone: 'brand',
    description: [
      `${badge('OBEY Recordatorio')}`,
      '',
      `> **${message}**`,
      '',
      highlight('Programado para', `<t:${Math.floor(parsed.data.deliverAt / 1000)}:F>`, { code: false }),
    ].join('\n'),
  })

  try {
    const user = await client.users.fetch(userId)
    if (user) {
      await user.send({ embeds: [embed] })
      return true
    }
  } catch {
    // Fallback to origin channel if DMs are closed.
  }

  try {
    const channel = await client.channels.fetch(channelId)
    if (channel?.isTextBased?.()) {
      await channel.send({ content: `<@${userId}>`, embeds: [embed] })
      return true
    }
  } catch {}
  return false
}

/**
 * Schedules a reminder using BullMQ when Redis is configured, or an unref'd timer fallback otherwise.
 */
async function scheduleReminder(client, { userId, guildId = null, channelId, message, delayMs }) {
  const deliverAt = Date.now() + delayMs
  const payload = ReminderPayloadSchema.parse({ userId, guildId, channelId, message, deliverAt })
  const redisUrl = String(process.env.OBEY_JOBS_REDIS_URL || process.env.REDIS_URL || '').trim()
  const jobsEnabled = process.env.OBEY_JOBS_ENABLED !== 'false'

  if (redisUrl && jobsEnabled) {
    try {
      const { Queue } = require('bullmq')
      const queue = new Queue('obey-reminders', { connection: { url: redisUrl } })
      const job = await queue.add('deliver', payload, {
        delay: delayMs,
        jobId: `rem:${userId}:${deliverAt}`,
        removeOnComplete: true,
        removeOnFail: 25,
      })
      await queue.close()
      return { mode: 'bullmq', jobId: String(job.id), deliverAt }
    } catch {
      // Fall back to in-process timer if Redis is unreachable.
    }
  }

  const safeDelay = Math.min(delayMs, MAX_TIMER_MS)
  const timer = setTimeout(() => {
    void deliverReminder(client, payload)
  }, safeDelay)
  if (typeof timer.unref === 'function') timer.unref()

  return { mode: 'memory', jobId: `mem:${userId}:${deliverAt}`, deliverAt }
}

module.exports = {
  MIN_DELAY_MS,
  MAX_DELAY_MS,
  ReminderPayloadSchema,
  parseReminderDelay,
  deliverReminder,
  scheduleReminder,
}
