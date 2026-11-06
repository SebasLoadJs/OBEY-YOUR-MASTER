const assert = require('node:assert/strict')
const test = require('node:test')
const { voteSkip } = require('../handlers/music/votes')

function fixture(ids = ['one', 'two', 'three']) {
  const state = { currentTrack: { encoded: 'track-one' }, playbackId: 'playing-one',
    voiceChannelId: 'voice', stopRequested: false }
  const members = new Map(ids.map(id => [id, {
    id, user: { bot: false }, voice: { channelId: 'voice' },
  }]))
  const voice = { id: 'voice', members }
  const guild = { id: 'guild', channels: { cache: new Map([['voice', voice]]) },
    members: { fetch: async ({ user }) => members.get(user) } }
  let skipCalls = 0
  const client = { music: { getState: () => state, skip: async () => { skipCalls++ } } }
  return { client, guild, state, members, skipCalls: () => skipCalls }
}

test('voteskip waits for a strict human majority instead of skipping on the first vote', async () => {
  const data = fixture()
  const first = await voteSkip(data.client, data.guild, 'one')
  assert.equal(first.status, 'added')
  assert.deepEqual([first.votes, first.required], [1, 2])
  assert.equal((await voteSkip(data.client, data.guild, 'one')).status, 'already_voted')
  assert.equal(data.skipCalls(), 0)
  const second = await voteSkip(data.client, data.guild, 'two')
  assert.equal(second.status, 'skipped')
  assert.equal(data.skipCalls(), 1)
})

test('removevoteskip removes only the caller vote for the active track', async () => {
  const data = fixture()
  await voteSkip(data.client, data.guild, 'one')
  assert.equal((await voteSkip(data.client, data.guild, 'one', { remove: true })).status, 'removed')
  assert.equal((await voteSkip(data.client, data.guild, 'one', { remove: true })).status, 'not_voted')
  assert.equal((await voteSkip(data.client, data.guild, 'two')).votes, 1)
  assert.equal(data.skipCalls(), 0)
})

test('users outside the voice channel and bots cannot vote', async () => {
  const data = fixture()
  data.members.get('one').voice.channelId = 'other'
  assert.equal((await voteSkip(data.client, data.guild, 'one')).status, 'not_in_voice')
  data.members.get('one').voice.channelId = 'voice'
  data.members.get('one').user.bot = true
  assert.equal((await voteSkip(data.client, data.guild, 'one')).status, 'not_in_voice')
  assert.equal(data.skipCalls(), 0)
})

test('new track or playback ID invalidates votes and pending fetches', async () => {
  const data = fixture()
  await voteSkip(data.client, data.guild, 'one')
  data.state.playbackId = 'playing-two'
  const second = await voteSkip(data.client, data.guild, 'two')
  assert.equal(second.status, 'added')
  assert.equal(second.votes, 1)
  let release
  data.guild.members.fetch = () => new Promise(resolve => { release = resolve })
  const pending = voteSkip(data.client, data.guild, 'three')
  data.state.currentTrack = { encoded: 'track-three' }
  release(data.members.get('three'))
  assert.equal((await pending).status, 'stale_track')
  assert.equal(data.skipCalls(), 0)
})

test('concurrent votes never send two skips and a rejected skip cannot announce success', async () => {
  const data = fixture(['one'])
  let release, notifyEntered
  const entered = new Promise(resolve => { notifyEntered = resolve })
  data.client.music.skip = async () => new Promise(resolve => { release = resolve; notifyEntered() })
  const pending = voteSkip(data.client, data.guild, 'one')
  await entered
  assert.equal((await voteSkip(data.client, data.guild, 'one')).status, 'skip_pending')
  release()
  assert.equal((await pending).status, 'skipped')

  const failed = fixture(['one'])
  failed.client.music.skip = async () => { throw Error('private backend error') }
  assert.equal((await voteSkip(failed.client, failed.guild, 'one')).status, 'skip_failed')
  assert.equal((await voteSkip(failed.client, failed.guild, 'one')).status, 'skip_failed')
})
