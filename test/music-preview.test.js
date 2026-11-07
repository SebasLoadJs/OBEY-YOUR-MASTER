const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const vm = require('node:vm')

function preview() {
  const source = fs.readFileSync(require.resolve('../dashboard/views/pages/player.ejs'), 'utf8')
  const button = { disabled: false, innerHTML: '' }, requests = [], messages = []
  let closed = 0
  const code = source.match(/async function previewAddAll\(\) \{[\s\S]*?\n\}/)[0]
  const context = vm.createContext({
    document: { getElementById: () => button },
    fetch: (_url, options) => new Promise(resolve => { requests.push({ uri: JSON.parse(options.body).uri, resolve: body => resolve({ json: async () => body }) }) }),
    toast: text => messages.push(text), closePreview: () => { closed++ }, openVcModal() {},
  })
  vm.runInContext('let _pvUri = "album-one", _pvTracks = [{}], _pvGeneration = 1, _pendingUri, _pendingBtn; const GID = "guild";\n' + code, context)
  return { button, requests, messages, context, closed: () => closed,
    add: () => vm.runInContext('previewAddAll()', context),
    next: () => { vm.runInContext('_pvGeneration++; _pvUri = "album-two"; _pvTracks = [{}]', context); button.disabled = false },
  }
}

test('repeated Add All requests for the same pending preview enqueue only once', async () => {
  const view = preview()
  const first = view.add(), repeated = view.add()
  const count = view.requests.length
  for (const request of view.requests) request.resolve({ ok: true, added: 14 })
  await Promise.all([first, repeated])
  assert.equal(count, 1)
})

test('an old Add All response cannot close or unlock a newer album request', async () => {
  const view = preview()
  const first = view.add()
  view.next()
  const second = view.add()
  view.requests[0].resolve({ ok: true, added: 14 })
  await first
  assert.equal(view.closed(), 0)
  assert.equal(view.messages.length, 0)
  assert.equal(view.button.disabled, true)
  view.requests[1].resolve({ ok: true, added: 10 })
  await second
  assert.equal(view.closed(), 1)
  assert.equal(view.messages.length, 1)
})
