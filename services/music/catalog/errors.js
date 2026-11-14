// Public catalog failure contract. Never expose upstream exception messages or secrets.
const PUBLIC_REASONS = new Set([
  'timeout', 'rate_limited', 'provider_auth', 'plugin_unavailable',
  'provider_unavailable', 'search_failed'
])
function catalogFailure(error) {
  const status = Number(error?.status || error?.statusCode || error?.response?.status)
  const code = String(error?.code || '').toLowerCase()
  const message = String(error?.message || '').toLowerCase()
  if (status === 429 || /rate.?limit|too.?many.?requests/.test(code) || /\b429\b/.test(message)) return 'rate_limited'
  if (status === 401 || status === 403 || /unauthori[sz]ed|forbidden|invalid.?client|invalid.?token/.test(code)) return 'provider_auth'
  if (status === 408 || status === 504 || /timeout|timed.?out|abort|cancel|etimedout/.test(code + ' ' + message)) return 'timeout'
  if (/plugin|metadata|loadsearch|unsupported|not.?implemented/.test(code + ' ' + message)) return 'plugin_unavailable'
  if (status >= 500 || status === 404 || /provider|spotify|unavailable|econnreset|enotfound/.test(code)) return 'provider_unavailable'
  return 'search_failed'
}
function publicCatalogReason(reason) {
  return PUBLIC_REASONS.has(reason) ? reason : 'search_failed'
}
module.exports = { catalogFailure, publicCatalogReason }
