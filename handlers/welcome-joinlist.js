// Safe joinlist explanations. Settings values are data, never JavaScript.
function compact(value) {
  return String(value ?? 'desconocido').replace(/[\r\n\t]/g, ' ').slice(0, 160)
}
function joinlistReason(kind, rule = {}, guildName) {
  const subject = compact(rule?.data)
  const server = compact(guildName)
  const texts = {
    noavatar: 'User not having an Avatar (joinlist)',
    username_contain: `Username contains ${subject} (joinlist)`,
    username_equal: `Username is equal to ${subject} (joinlist)`,
    userid: `User ID is equal to ${subject} (joinlist)`,
    server_in_common: `You are in the Guild ${server} (joinlist)`,
    server_not_in_common: `You are not in the Guild ${server} (joinlist)`,
  }
  return String(texts[kind] || 'Joinlist rule').slice(0, 512)
}
module.exports = { joinlistReason }
