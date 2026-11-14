const { cardMedia } = require('./media')
const { cardPool } = require('./pool')
const { cardAssetsFor } = require('./assets')
const {
  formatCardDateEs,
  formatDurationEs,
  renderV6WelcomeCard,
  renderV6FarewellCard,
  renderV6MusicCard,
  renderV6ProfileCard,
} = require('./v6')
const drawNoise = (...args) => require('./renderer').drawNoise(...args)
const drawCircularAvatar = (...args) => require('./renderer').drawCircularAvatar(...args)
const fitCardText = (...args) => require('./renderer').fitCardText(...args)
const renderWelcomeCard = options => cardPool().render('welcome', options)
const renderLeaveCard = options => cardPool().render('leave', options)

function projectedCardData(member) {
  return { username: member.user.username, discriminator: member.user.discriminator,
    guildName: member.guild.name, memberCount: member.guild.memberCount }
}
function projectedCardMeta(member, kind, customMessage) {
  const now = Date.now()
  const createdTs = Number(member?.user?.createdTimestamp || (member?.user?.createdAt ? member.user.createdAt.getTime() : 0))
  const joinedTs = Number(member?.joinedTimestamp || (member?.joinedAt ? member.joinedAt.getTime() : 0))
  const meta = {}
  if (createdTs > 0) {
    meta.accountCreatedAt = formatCardDateEs(createdTs)
    meta.accountAge = formatDurationEs(Math.max(0, now - createdTs))
  }
  if (joinedTs > 0) {
    meta.joinedAt = formatCardDateEs(joinedTs)
  }
  if (kind === 'leave') {
    meta.leftAt = formatCardDateEs(now)
    if (joinedTs > 0) meta.membershipDuration = formatDurationEs(Math.max(0, now - joinedTs))
  }
  if (typeof customMessage === 'string' && customMessage.trim()) {
    meta.message = customMessage
      .replace(/\{user\}/gi, `@${member?.user?.username || 'Miembro'}`)
      .replace(/\{username\}/gi, member?.user?.username || 'Miembro')
      .replace(/\{server\}|\{guild\}/gi, member?.guild?.name || 'OBEY Community')
      .slice(0, 240)
  }
  return meta
}
async function renderConfiguredMembershipCard(settings, member, kind, { dm = false, media = cardMedia, renderer = cardPool(), assets = cardAssetsFor(settings) } = {}) {
  const get = key => settings.get(member.guild.id, `${kind}.${key}${dm ? 'dm' : ''}`)
  const rawColor = get('framecolor')
  const frameColor = typeof rawColor === 'string' ? rawColor : '#3A98F0'
  const accentColor = /^(#[0-9a-f]{6}|white)$/i.test(frameColor) ? frameColor.replace(/^white$/i, '#FFFFF9') : '#5865F2'
  const options = { data: projectedCardData(member),
    meta: projectedCardMeta(member, kind, get('msg')),
    accentColor,
    frameColor: kind === 'welcome' && get('frame') !== false && /^(#[0-9a-f]{6}|white)$/i.test(frameColor) ? frameColor : null,
    showAvatar: kind === 'welcome' ? get('pb') !== false : Boolean(get('pb')),
    showDiscriminator: Boolean(get('discriminator')), showMemberCount: Boolean(get('membercount')),
    showServerName: Boolean(get('servername')), isLeave: kind === 'leave' }
  const background = get('background')
  const avatarURL = options.showAvatar ? member.user.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true }) : null
  return renderer.render(kind, async () => {
    const selection = assets ? await assets.background(member.guild.id, `${kind}${dm ? 'Dm' : ''}`) : { managed: false }
    const [avatarBuffer, backgroundBuffer] = await Promise.all([avatarURL ? media.optional(avatarURL) : null,
      selection.managed ? selection.buffer : background ? media.optional(background) : null])
    return { ...options, avatarBuffer, backgroundBuffer }
  })
}
const renderConfiguredWelcomeCard = (settings, member, options) => renderConfiguredMembershipCard(settings, member, 'welcome', options)
const renderConfiguredLeaveCard = (settings, member, options) => renderConfiguredMembershipCard(settings, member, 'leave', options)

module.exports = {
  drawNoise,
  drawCircularAvatar,
  fitCardText,
  renderLeaveCard,
  renderWelcomeCard,
  renderConfiguredWelcomeCard,
  renderConfiguredLeaveCard,
  renderV6WelcomeCard,
  renderV6FarewellCard,
  renderV6MusicCard,
  renderV6ProfileCard,
}
