const cancelled = () => Object.assign(Error('music_playback_cancelled'), { code: 'music_playback_cancelled' })

// Search before voice effects. The native collection operation owns insertion
// and confirmation; this service only captures the request's lifetime.
async function playPriority(client, { guildId, voiceChannelId, textChannelId, query, requester, skip = false, authorize }) {
  const state = client.music.getState(guildId), epoch = state.stopRequestEpoch || 0
  const assertCurrent = () => {
    if (client._shuttingDown || client.music.getState(guildId) !== state || state.stopRequested || (state.stopRequestEpoch || 0) !== epoch) throw cancelled()
  }
  assertCurrent()
  const result = await client.music.search(query, requester, { guildId, entryPoint: 'discord' })
  assertCurrent()
  const track = result?.tracks?.[0]
  if (!track) throw Object.assign(Error('music_no_search_results'), { code: 'music_no_search_results' })
  // Both commands retain their existing first-result contract for URL collections.
  const isNow = skip || !state.currentTrack
  await client.music.playCollection(guildId, voiceChannelId, textChannelId, [track], requester, { front: true, skip, authorize })
  assertCurrent()
  return { track, isNow }
}
module.exports = { playPriority }
