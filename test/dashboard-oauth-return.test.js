const assert = require('node:assert/strict')
const test = require('node:test')
const { dashboardReturnTo, sessionAuth } = require('../dashboard/auth')

test('OAuth keeps only approved panel destinations', () => {
  assert.equal(dashboardReturnTo('/panel'), '/panel')
  assert.equal(dashboardReturnTo('/app'), '/app/')
  assert.equal(dashboardReturnTo('/app/'), '/app/')
  assert.equal(dashboardReturnTo('https://example.com'), '/dashboard')
  assert.equal(dashboardReturnTo('//example.com'), '/dashboard')
})

test('unauthenticated panel requests preserve their destination through login', async () => {
  let location
  await sessionAuth(async () => { throw Error('should not refresh') })({ path: '/panel', session: {} }, {
    set: () => ({ vary: () => {} }),
    redirect: value => { location = value },
  }, () => { throw Error('should not continue') })
  assert.equal(location, '/login?reason=not_logged_in&returnTo=%2Fpanel')
})
