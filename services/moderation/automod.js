'use strict'

const INVITE_REGEX = /(?:discord\.gg|discord\.com\/invite|discordapp\.com\/invite)\/[a-z0-9-]+/i
const LINK_REGEX = /https?:\/\/[^\s]+/i
const spamWindows = new Map()

function normalizeAutoMod(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const words = Array.isArray(src.blockedWords)
    ? src.blockedWords.map(w => String(w || '').trim().toLowerCase().slice(0, 64)).filter(Boolean).slice(0, 100)
    : []
  return {
    antispam: Boolean(src.antispam),
    antilinks: Boolean(src.antilinks),
    antiinvite: Boolean(src.antiinvite),
    anticaps: Boolean(src.anticaps),
    blockedWords: [...new Set(words)],
  }
}

function readAutoMod(client, guildId) {
  return normalizeAutoMod(client?.settings?.get?.(guildId, 'automod'))
}

async function saveAutoMod(client, guildId, raw) {
  const next = normalizeAutoMod(raw)
  if (client?.settings?.set) {
    await Promise.resolve(client.settings.set(guildId, next, 'automod'))
  }
  return next
}

function evaluateMessage(content, config, { guildId, userId, now = Date.now() } = {}) {
  const text = String(content || '')
  if (!text) return null

  if (config.antiinvite && INVITE_REGEX.test(text)) {
    return 'antiinvite'
  }
  if (config.antilinks && LINK_REGEX.test(text)) {
    return 'antilinks'
  }
  if (config.blockedWords?.length) {
    const lower = text.toLowerCase()
    if (config.blockedWords.some(word => lower.includes(word))) {
      return 'blocked_word'
    }
  }
  if (config.anticaps && text.length >= 12) {
    const letters = text.replace(/[^a-zA-Z]/g, '')
    if (letters.length >= 10) {
      const upper = letters.replace(/[^A-Z]/g, '').length
      if (upper / letters.length >= 0.75) return 'anticaps'
    }
  }
  if (config.antispam && guildId && userId) {
    const key = `${guildId}:${userId}`
    const recent = (spamWindows.get(key) || []).filter(ts => now - ts < 5000)
    recent.push(now)
    spamWindows.set(key, recent)
    if (recent.length >= 6) return 'antispam'
  }
  return null
}

module.exports = {
  normalizeAutoMod,
  readAutoMod,
  saveAutoMod,
  evaluateMessage,
}
