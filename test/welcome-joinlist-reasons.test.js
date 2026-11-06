const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const { joinlistReason } = require('../handlers/welcome-joinlist')

test('joinlist messages interpolate values as ordinary text, never executable expressions', () => {
  const malicious = '${process.exit(99)}`\\n @everyone'
  const reason = joinlistReason('username_contain', { data: malicious })
  assert.ok(reason.includes('${process.exit(99)}'))
  assert.ok(reason.includes('@everyone'))
  assert.ok(!reason.includes('\n'))
  assert.match(reason, /^Username contains /)
})

test('joinlist reason is bounded and handles missing rule or guild names', () => {
  assert.equal(joinlistReason('noavatar'), 'User not having an Avatar (joinlist)')
  assert.ok(joinlistReason('username_equal', { data: 'x'.repeat(400) }).length < 220)
  assert.match(joinlistReason('server_not_in_common', {}, null), /desconocido/)
  assert.equal(joinlistReason('unsupported'), 'Joinlist rule')
})

test('joinlist member enforcement has no direct eval of rule reasons', () => {
  const source = fs.readFileSync(path.join(__dirname, '../handlers/welcome.js'), 'utf8')
  assert.doesNotMatch(source, /eval\\(reason\\)/)
  assert.match(source, /joinlistReason\\(/)
})
