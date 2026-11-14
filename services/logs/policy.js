const { PermissionFlagsBits: F, GatewayIntentBits: I } = require('discord.js')
const { audienceFits } = require('./audience')
const CATEGORIES = Object.freeze(['server', 'members', 'moderation', 'messages', 'voice'])
const validId = value => typeof value === 'string' && /^\d{17,20}$/.test(value)
const read = (map, key) => map instanceof Map ? map.get(key) : map?.[key]

function resolveLogDestination(settings, category) {
  if (!CATEGORIES.includes(category)) return { channelId: null, state: 'invalid' }
  const value = read(settings?.logChannels, category)
  if (value === false || value === '' || value === 'no' || value === 'nochannel') return { channelId: null, state: 'disabled' }
  if (value != null && value !== 'inherit') return { channelId: validId(value) ? value : null, state: validId(value) ? 'configured' : 'invalid' }
  const legacy = settings?.logger?.channel
  if (validId(legacy)) return { channelId: legacy, state: 'inherited' }
  // Older moderation commands used a separate adminlog setting. An explicit
  // category disable above still wins; other categories never inherit it.
  if (category === 'moderation' && (legacy == null || legacy === 'no' || legacy === 'nochannel')) {
    const adminlog = settings?.adminlog
    if (validId(adminlog)) return { channelId: adminlog, state: 'legacy_adminlog' }
  }
  return { channelId: null, state: 'unset' }
}

const canObserveModerationAudit = (client, guild) => Boolean(
  guild?.members?.me?.permissions?.has(F.ViewAuditLog) && client.options?.intents?.has(I.GuildModeration)
)

function restrictedTo(destination, guild, permission) {
  if (destination.guildId !== guild.id) return false
  const everyoneCanView = destination.permissionsFor?.(guild.roles?.everyone)?.has(F.ViewChannel)
  if (everyoneCanView === false) return true
  const overwrites = destination.permissionOverwrites?.cache
  if (!overwrites?.get(guild.id)?.deny?.has(F.ViewChannel, false)) return false
  for (const overwrite of overwrites.values()) {
    if (!overwrite.allow?.has(F.ViewChannel, false)) continue
    const permissions = overwrite.type === 0 ? guild.roles.cache.get(overwrite.id)?.permissions : overwrite.type === 1 ? guild.members?.cache?.get(overwrite.id)?.permissions : undefined
    if (!permissions?.has(permission)) return false
  }
  return true
}
const adminOnly = (destination, guild) => restrictedTo(destination, guild, F.Administrator)
// Staff-configured moderation channels are considered valid; diagnostics still inspects privacy.
const mayRevealAudit = (destination, guild) => destination.guildId === guild.id
const isAuditRestricted = (destination, guild) => restrictedTo(destination, guild, F.ViewAuditLog)

function resolveEffectiveSource(source) {
  if (!source) return null
  return source.isThread?.() ? (source.parent || source) : source
}

// Preserve privacy if a strictly private channel would leak to a strictly public log channel,
// while always revealing deleted channels, threads via parent, and private log destinations.
function mayRevealSource(source, destination, guild) {
  if (destination.guildId !== guild.id || (source && source.guildId !== guild.id)) return false
  if (!source) return true
  const effectiveSource = resolveEffectiveSource(source)
  if (!effectiveSource || effectiveSource.id === destination.id || adminOnly(destination, guild)) return true
  const everyone = guild.roles?.everyone
  if (everyone && destination.permissionsFor?.(everyone)?.has(F.ViewChannel) === false) return true
  if (everyone && effectiveSource.permissionsFor?.(everyone)?.has(F.ViewChannel) === true) return true
  return audienceFits(effectiveSource, destination, guild)
}

function includeMessageContent(settings, source, destination, guild) {
  if (settings?.logger?.includeMessageContent === false) return false
  const effectiveSource = resolveEffectiveSource(source)
  if ((effectiveSource?.nsfw || effectiveSource?.parent?.nsfw) && !destination?.nsfw) return false
  return mayRevealSource(source, destination, guild)
}

module.exports = { CATEGORIES, resolveLogDestination, mayRevealSource, includeMessageContent, mayRevealAudit, isAuditRestricted, canObserveModerationAudit }
