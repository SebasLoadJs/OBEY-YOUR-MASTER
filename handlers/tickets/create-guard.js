// Prevent concurrent ticket creations for a user within one bot process.
// This is not a distributed lock; multi-worker deployments need a durable lease.
const active = new Set()
function keyFor(guildId, userId, system) {
  if (!guildId || !userId || !system) throw new Error('ticket_create_identity_required')
  return JSON.stringify([guildId, userId, system])
}
function acquire(key) {
  if (active.has(key)) return false
  active.add(key)
  return true
}
function release(key) { active.delete(key) }
async function withTicketCreation(key, operation) {
  if (!acquire(key)) return { status: 'pending' }
  try { return { status: 'completed', value: await operation() } }
  finally { release(key) }
}
module.exports = { keyFor, withTicketCreation }
