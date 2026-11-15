const { allowedMusicTrack } = require('./nodes/config')
const { sameRecording } = require('./recordings')
const { tracksFromResolve } = require('./utils')
const { loadNodeTracks } = require('./nodes')
const { viewTrack, toTrack } = require('./tracks')

function createRecoveryPolicy({ now = Date.now, maxAttempts = 5 } = {}) {
  const entries = new Map()
  const entry = id => {
    if (!entries.has(id)) entries.set(id, { generation: 0, attempts: 0, nextAt: 0, cancelled: false })
    return entries.get(id)
  }
  return {
    generation: id => entry(id).generation,
    eligible(id) { const value = entry(id); return !value.cancelled && value.attempts < maxAttempts && now() >= value.nextAt },
    delay(id) { const value = entry(id); return value.cancelled || value.attempts >= maxAttempts ? null : Math.max(0, value.nextAt - now()) },
    failed(id) {
      const value = entry(id)
      value.attempts++
      const exhausted = value.attempts >= maxAttempts
      const delayMs = Math.min(60000, 5000 * 2 ** (value.attempts - 1))
      value.nextAt = now() + delayMs
      return { attempts: value.attempts, exhausted, delayMs }
    },
    succeeded(id) { Object.assign(entry(id), { attempts: 0, nextAt: 0 }) },
    retry(id) { const value = entry(id); Object.assign(value, { generation: value.generation + 1, attempts: 0, nextAt: 0, cancelled: false }) },
    cancel(id) { const value = entry(id); value.generation++; value.cancelled = true },
  }
}

// Recording selection is OBEY policy. Queue progression and the actual retry
// remain native NyxLink operations. Never displace a queued/user-selected song.
async function recoverRecording(client, id, player, failed = player.current) {
  if (!failed || !['youtube', 'ytmusic', 'youtubemusic', 'spotify'].includes(failed.sourceName) || failed.userData?.obeyRecoveryAttempted || player.queue.size || player.autoPlay) return false
  const state = client.music.getState(id), playbackId = state.playbackId, epoch = state.stopRequestEpoch || 0
  const eligible = () => !client._shuttingDown && client.music.getState(id) === state && !state.stopRequested &&
    (state.stopRequestEpoch || 0) === epoch && state.playbackId === playbackId && client.music.getPlayer(id) === player &&
    !player.destroyed && !player.queue.size && !player.autoPlay && (!player.current || player.current === failed)
  if (!eligible()) return false
  failed.userData.obeyRecoveryAttempted = true
  const response = await loadNodeTracks(player.node, `amsearch:${failed.title || ''} ${failed.author || ''}`).catch(() => null)
  if (!eligible()) return false
  const row = tracksFromResolve(response).find(row => row.encoded && row.info?.sourceName === 'applemusic' && allowedMusicTrack(row) && sameRecording(viewTrack(failed), row))
  if (!row) return false
  const replacement = toTrack(row, failed.requester, player.node)
  replacement.userData.obeyRecoveryAttempted = true
  return player.play({ track: replacement })
}

module.exports = { createRecoveryPolicy, recoverRecording }
