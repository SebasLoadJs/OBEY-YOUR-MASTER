function parseQueuePosition(value) {
  if (typeof value === 'string') {
    if (!/^\d+$/.test(value.trim())) return NaN
    value = Number(value.trim())
  }
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : NaN
}
module.exports = { parseQueuePosition }
