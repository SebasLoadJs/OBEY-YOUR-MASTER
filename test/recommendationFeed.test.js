const test = require('node:test')
const assert = require('node:assert/strict')
const { chooseSeeds, mergeRecommendations } = require('../services/music/recommendationFeed')

const track = (title, author, uri) => ({ title, author, uri, sourceName: 'youtube' })

test('recommendations use distinct artists from the supplied personal or guild history', () => {
  const seeds = chooseSeeds([
    track('First', 'Artist A', 'https://example.com/a'),
    track('Another', 'Artist A', 'https://example.com/b'),
    track('Third', 'Artist B', 'https://example.com/c'),
  ])
  assert.deepEqual(seeds.map(seed => seed.author), ['Artist A', 'Artist B'])
})

test('recommendations exclude known recordings and duplicate results', () => {
  const known = [track('Known', 'Artist A', 'https://example.com/known')]
  const tracks = mergeRecommendations([
    [track('Known', 'Artist A', 'https://example.com/alternate'), track('Fresh', 'Artist B', 'https://example.com/fresh')],
    [track('Fresh', 'Artist B', 'https://example.com/fresh'), track('Different', 'Artist C', 'https://example.com/different')],
  ], known)
  assert.deepEqual(tracks.map(row => row.title), ['Fresh', 'Different'])
})
