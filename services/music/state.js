const { randomUUID } = require('node:crypto')
const { FILTER_PRESETS } = require('./filters')
const { clampMs } = require('./utils')
// Guild music state management
const playerStates = new Map()   // guildId → state object
const liveMessages = new Map()   // guildId → { messageId, channelId }
const liveTimers   = new Map()   // guildId → intervalId

function getState(guildId) {
  if (!playerStates.has(guildId)) {
    playerStates.set(guildId, {
      sessionId:      randomUUID(),
      revision:       0,
      status:         'disconnected',
      stopRequested:  false,
      nodePreference: 'auto',
      queue:          [],
      currentTrack:   null,
      history:        [],   // in-memory last 10 tracks
      loop:           'none',
      volume:         100,
      filter:         'none',
      paused:         false,
      textChannelId:  null,
      voiceChannelId: null,
      autoplay:       false,
      autoplayPending: false,
      autoplayTransfer: false,
      radioMode:      false,
      shuffle:        false,
      startedAt:      null, // Date.now() when current track started
      lastPosition:   0,
    })
  }
  return playerStates.get(guildId)
}

function resetState(guildId) {
  if (playerStates.has(guildId)) {
    const s = playerStates.get(guildId)
    s.queue = []; s.currentTrack = null; s.history = []
    s.loop = 'none'; s.paused = false; s.filter = 'none'
    s.startedAt = null; s.lastPosition = 0; s.autoplay = false; s.autoplayPending = false; s.autoplayTransfer = false; s.radioMode = false; s.shuffle = false
  }
}

const bound = new WeakMap()
function bindState(state, player) {
  if (bound.get(state) === player) return state
  const { viewTrack, toTrack } = require('./tracks')
  const fields = {
    currentTrack: [() => viewTrack(player.current), value => { player.current = value ? toTrack(value, null, player.node) : null }],
    queue: [() => player.queue.tracks.map(viewTrack), value => { player.queue.tracks = value.map(row => toTrack(row, null, player.node)) }],
    history: [() => player.previous.slice().reverse().map(viewTrack), value => { player.previous = value.slice().reverse().map(row => toTrack(row, null, player.node)) }],
    voiceChannelId: [() => player.voiceChannelId, value => { player.voiceChannelId = value }],
    textChannelId: [() => player.textChannelId, value => { player.textChannelId = value }],
    volume: [() => player.volume, value => { player.volume = value }],
    paused: [() => player.paused, value => { player.paused = value }],
    loop: [() => player.loop === 'off' ? 'none' : player.loop, value => { player.setLoop(value === 'none' ? 'off' : value) }],
    autoplay: [() => player.autoPlay, value => { player.setAutoPlay(Boolean(value)) }],
  }
  for (const [name, [get, set]] of Object.entries(fields)) Object.defineProperty(state, name, { enumerable: true, configurable: true, get, set })
  bound.set(state, player)
  return state
}
function rate(state) {
  const scale = (state.filter === 'custom' ? state.customFilters : FILTER_PRESETS[state.filter])?.timescale
  const positive = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 1
  return positive(scale?.speed) * positive(scale?.rate)
}

function running(state) {
  return Boolean(state?.startedAt && !state.paused && (!state.status || state.status === 'playing'))
}

function position(state, now = Date.now()) {
  const base = Number(state?.lastPosition) || 0
  const elapsed = running(state) ? base + Math.max(0, now - (state.startedAt + base)) * rate(state) : base
  return clampMs(elapsed, Number((state?.currentTrack?.info || state?.currentTrack)?.length || 0))
}

function anchor(state, elapsed, now = Date.now()) {
  state.lastPosition = elapsed
  state.startedAt = state.paused ? null : now - elapsed
}

function nodePosition(state, sample) {
  if (!Number.isFinite(sample?.position) || sample.position < 0) return null
  // Remote nodes have independent wall clocks; use bounded WebSocket transit rather than comparing Date.now() - sample.time.
  const transitMs = Number.isFinite(sample.ping) && sample.ping > 0 ? Math.min(200, Math.round(sample.ping / 4)) : 40
  const advance = !state.paused && sample.connected !== false ? transitMs * rate(state) : 0
  return clampMs(sample.position + advance, Number((state.currentTrack?.info || state?.currentTrack)?.length || 0))
}

// Restore the order of the native NyxLink queue without creating a second queue.
const snapshots = new WeakMap()
function nativeTracks(player) {
  const rows = player?.queue?.all ?? player?.queue?.tracks
  if (!Array.isArray(rows)) throw Error('native_queue_unavailable')
  return rows
}
function remember(player) { snapshots.set(player, nativeTracks(player).slice()) }
function restore(player) {
  const original = snapshots.get(player)
  snapshots.delete(player)
  if (!original) return false
  const rows = nativeTracks(player), order = new Map()
  for (const [index, track] of original.entries()) if (!order.has(track)) order.set(track, index)
  const known = rows.filter(track => order.has(track)).sort((a, b) => order.get(a) - order.get(b))
  const added = rows.filter(track => !order.has(track))
  player.queue.tracks = [...known, ...added]
  return true
}
function forget(player) { if (player) snapshots.delete(player) }

module.exports = {
  playerStates, liveMessages, liveTimers, getState, resetState, bindState,
  rate, running, position, anchor, nodePosition,
  remember, restore, forget,
}
