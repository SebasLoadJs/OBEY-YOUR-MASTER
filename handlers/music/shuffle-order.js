// Restore the order of the native NyxLink queue without creating a second queue.
// The snapshot is scoped to the native Player (and therefore the guild session).
const snapshots = new WeakMap()
function nativeTracks(player) {
  const rows = player?.queue?.all ?? player?.queue?.tracks
  if (!Array.isArray(rows)) throw Error('native_queue_unavailable')
  return rows
}
function remember(player) {
  snapshots.set(player, nativeTracks(player).slice())
}
function restore(player) {
  const original = snapshots.get(player)
  snapshots.delete(player)
  if (!original) return false
  const rows = nativeTracks(player)
  const order = new Map()
  for (const [index, track] of original.entries()) if (!order.has(track)) order.set(track, index)
  const known = rows.filter(track => order.has(track)).sort((a, b) => order.get(a) - order.get(b))
  // New songs were not in the snapshot; keep their current relative order.
  const added = rows.filter(track => !order.has(track))
  player.queue.tracks = [...known, ...added]
  return true
}
function forget(player) {
  if (player) snapshots.delete(player)
}
module.exports = { remember, restore, forget }
