const assert = require('node:assert/strict')
const test = require('node:test')
const { dashboardReturnTo, sessionAuth } = require('../dashboard/auth')
const { createDiscordOAuth } = require('../dashboard/oauth')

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

test('OAuth errors identify the failing exchange stage without logging tokens', async () => {
  const providerError = Object.assign(new Error('private provider response'), { response: { status: 400, data: { error: 'invalid_grant' } } })
  const oauth = createDiscordOAuth({ post: async () => { throw providerError } }, { clientId: 'client', clientSecret: 'secret', redirectUri: 'https://example.com/auth/callback' })
  await assert.rejects(oauth.exchange('invalid'), error => error === providerError && error.oauthPhase === 'token')
})

test('OAuth identifies invalid guild data separately from token exchange', async () => {
  const oauth = createDiscordOAuth({
    post: async () => ({ data: { access_token: 'access', refresh_token: 'refresh', expires_in: 3600, token_type: 'Bearer' } }),
    get: async url => ({ data: url.endsWith('/guilds') ? [{ id: 'invalid-id', permissions: '0' }] : { id: '123456789012345678', username: 'Tester' } }),
  }, { clientId: 'client', clientSecret: 'secret', redirectUri: 'https://example.com/auth/callback' })
  await assert.rejects(oauth.exchange('valid'), error => error.code === 'permissions_unavailable' && error.oauthPhase === 'guilds_validation')
})
