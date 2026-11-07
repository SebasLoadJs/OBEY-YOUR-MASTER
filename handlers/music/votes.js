// One vote ledger per bot instance and guild. NyxLink remains the only playback authority.
const ledgers = new WeakMap()

function store(client) {
  let votes = ledgers.get(client)
  if (!votes) { votes = new Map(); ledgers.set(client, votes) }
  return votes
}
function identity(state) {
  return { playbackId: state.playbackId || null, track: state.currentTrack }
}
function stillCurrent(state, marker) {
  return Boolean(state?.currentTrack) && state.currentTrack === marker.track &&
    (state.playbackId || null) === marker.playbackId && !state.stopRequested
}
function eligibleListeners(channel, member) {
  const listeners = new Set()
  for (const item of channel.members?.values?.() || []) {
    if (item?.user?.bot || item?.voice?.channelId !== channel.id) continue
    listeners.add(item.id)
  }
  // Discord voice-state caches can lag behind the explicit member fetch.
  if (!member.user?.bot && member.voice?.channelId === channel.id) listeners.add(member.id)
  return listeners
}

async function voteSkip(client, guild, userId, { remove = false } = {}) {
  if (!client?.music?.getState || !guild?.id || !userId) return { status: 'unavailable' }
  const current = client.music.getState(guild.id)
  if (!current?.currentTrack || current.stopRequested) return { status: 'no_track' }
  const marker = identity(current)
  const voiceId = current.voiceChannelId
  const channel = guild.channels?.cache?.get(voiceId)
  if (!voiceId || !channel) return { status: 'no_voice_channel' }

  const votes = store(client)
  let entry = votes.get(guild.id)
  if (!entry || !stillCurrent(current, entry.marker)) {
    entry = { marker, voters: new Set(), pending: false }
    votes.set(guild.id, entry)
  }
  if (entry.pending) return { status: 'skip_pending' }

  if (remove) {
    const removed = entry.voters.delete(userId)
    return { status: removed ? 'removed' : 'not_voted', votes: entry.voters.size }
  }

  let member
  try { member = await guild.members.fetch({ user: userId, force: true }) }
  catch { return { status: 'unavailable' } }
  const refreshed = client.music.getState(guild.id)
  if (!stillCurrent(refreshed, entry.marker) || refreshed.voiceChannelId !== voiceId || votes.get(guild.id) !== entry) {
    return { status: 'stale_track' }
  }
  if (entry.pending) return { status: 'skip_pending' }
  if (member?.user?.bot || member?.voice?.channelId !== voiceId) return { status: 'not_in_voice' }

  const eligible = eligibleListeners(channel, member)
  for (const id of entry.voters) if (!eligible.has(id)) entry.voters.delete(id)
  const repeated = entry.voters.has(userId)
  entry.voters.add(userId)
  const required = Math.floor(eligible.size / 2) + 1
  if (entry.voters.size < required) {
    return { status: repeated ? 'already_voted' : 'added', votes: entry.voters.size, required }
  }
  // A natural track change between vote confirmation and skip must not
  // accidentally skip the next recording.
  if (!stillCurrent(client.music.getState(guild.id), entry.marker)) {
    votes.delete(guild.id)
    return { status: 'stale_track' }
  }
  // Lock synchronously before awaiting the native skip operation.
  entry.pending = true
  try {
    await client.music.skip(guild.id, 1, entry.marker)
    if (votes.get(guild.id) === entry) votes.delete(guild.id)
    return { status: 'skipped', votes: entry.voters.size, required }
  } catch (error) {
    // No success message if the backend rejects the transition.
    if (votes.get(guild.id) === entry) votes.delete(guild.id)
    return { status: error?.code === 'music_stale_track' ? 'stale_track' : 'skip_failed', votes: entry.voters.size, required }
  }
}

module.exports = { voteSkip }
