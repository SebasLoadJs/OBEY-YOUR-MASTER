// Bounded, per-process audit delivery deduplication.
// Discord's enforceNonce is the cross-restart mitigation for a short delivery window.
function createAuditDeduplication(now = Date.now, { ttlMs = 300000, limit = 4096 } = {}) {
  const pending = new Set()
  const completed = new Map()
  function purge() {
    const time = now()
    for (const [key, expiry] of completed) if (expiry <= time) completed.delete(key)
    while (completed.size > limit) completed.delete(completed.keys().next().value)
  }
  function keyFor(record) {
    if (!/^\d{17,20}$/.test(record?.auditEntryId || '') ||
      !/^\d{17,20}$/.test(record?.guildId || '') || !record.category || !record.kind) return null
    return JSON.stringify([record.guildId, record.category, record.kind, record.auditEntryId])
  }
  return {
    begin(record) {
      const key = keyFor(record)
      if (!key) return null
      purge()
      if (pending.has(key) || completed.has(key)) return false
      pending.add(key)
      return key
    },
    finish(key, delivered) {
      if (!key || key === false) return
      pending.delete(key)
      if (delivered) completed.set(key, now() + ttlMs)
      purge()
    },
    forget(guildId) {
      for (const key of completed.keys()) if (JSON.parse(key)[0] === guildId) completed.delete(key)
      for (const key of pending) if (JSON.parse(key)[0] === guildId) pending.delete(key)
    },
    stats: () => ({ pending: pending.size, remembered: completed.size }),
  }
}
module.exports = { createAuditDeduplication }
