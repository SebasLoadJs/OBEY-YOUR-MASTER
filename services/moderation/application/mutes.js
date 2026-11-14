const { PermissionFlagsBits } = require('discord.js')
const { prefixAllowed } = require('../../../services/moderation/access')
const { entries, saveRoleMute, removeMemberMutes, removeRoleMute, sameEntry, withMemberMute } = require('../infrastructure/mutes')
const { emitModerationLog } = require('./logging')

const MAX_ROLE_DURATION = 365 * 86400000
const MAX_TIMEOUT = 28 * 86400000
const MUTE_OVERWRITE = {
  SendMessages: false,
  AddReactions: false,
  Connect: false,
  Speak: false,
}

function parseDuration(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const ms = require('ms')
  let duration
  try { duration = ms(value.trim()) } catch { return null }
  return Number.isSafeInteger(duration) && duration > 0 && duration <= MAX_ROLE_DURATION ? duration : null
}

async function access(client, guild, actorId, targetId, command, permission) {
  if (client._shuttingDown) return { status: 'stopping' }
  if (!/^\d{17,20}$/.test(String(targetId)) || [actorId, client.user.id, guild.ownerId].includes(targetId))
    return { status: 'invalidTarget' }
  let actor, bot, member
  try {
    await guild.roles.fetch()
    ;[actor, bot, member] = await Promise.all([
      guild.members.fetch({ user: actorId, force: true }),
      guild.members.fetchMe({ force: true }),
      guild.members.fetch({ user: targetId, force: true }),
    ])
  } catch { return { status: 'accessUnconfirmed' } }
  if (actor?.id !== actorId || member?.id !== targetId || member.guild?.id !== guild.id)
    return { status: 'accessUnconfirmed' }
  const grant = command === 'tempmute' ? 'mute' : command
  let allowed
  try {
    allowed = prefixAllowed(client, guild, actor, grant) ||
      command === 'permamute' && actor.permissions.has(PermissionFlagsBits.ManageRoles)
  } catch { return { status: 'accessUnconfirmed' } }
  if (!allowed) return { status: 'permission' }
  if (permission && !bot.permissions.has(permission)) return { status: 'botPermission' }
  if (actorId !== guild.ownerId && member.roles.highest.comparePositionTo(actor.roles.highest) >= 0)
    return { status: 'hierarchy' }
  if (client._shuttingDown) return { status: 'stopping' }
  return { status: 'allowed', member, bot }
}

function configuredRole(guild, settings) {
  const configured = settings?.roleId && guild.roles.cache.get(settings.roleId)
  return configured || guild.roles.cache.find(role => !role.managed && role.name.toLowerCase() === 'muted') || null
}

async function ensureRole(guild, bot, settings, create) {
  let role = configuredRole(guild, settings)
  if (!role && create) role = await guild.roles.create({ name: 'muted', permissions: 0n, reason: 'Rol de silencio de OBEY' })
  if (!role || role.managed || role.position >= bot.roles.highest.position) return null
  return role
}

async function prepareRole(guild, bot, role) {
  for (const channel of guild.channels.cache.values()) {
    if (!channel.permissionOverwrites) continue
    const overwrite = channel.permissionOverwrites.cache.get(role.id)
    if (overwrite && [
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.AddReactions,
      PermissionFlagsBits.Connect,
      PermissionFlagsBits.Speak,
    ].every(bit => overwrite.deny.has(bit))) continue
    if (!channel.permissionsFor(bot)?.has(PermissionFlagsBits.ManageChannels)) return false
    try { await channel.permissionOverwrites.edit(role, MUTE_OVERWRITE, { reason: 'Aplicar rol de silencio' }) }
    catch { return false }
  }
  return true
}

async function applyRoleMuteUnlocked(client, { guild, actorId, targetId, command, duration, reason, channelId }) {
  const check = await access(client, guild, actorId, targetId, command, PermissionFlagsBits.ManageRoles)
  if (check.status !== 'allowed') return check
  if (duration !== -1 && (!Number.isSafeInteger(duration) || duration < 1 || duration > MAX_ROLE_DURATION))
    return { status: 'invalidDuration' }
  let role
  try { role = await ensureRole(guild, check.bot, client.settings.get(guild.id, 'mute'), command !== 'mute') }
  catch { return { status: 'roleFailed' } }
  if (!role) return { status: 'roleUnavailable' }
  if (!check.member.manageable) return { status: 'hierarchy' }
  if (!(await prepareRole(guild, check.bot, role))) return { status: 'overwriteFailed' }
  const alreadyHadRole = check.member.roles.cache.has(role.id)
  try { if (!alreadyHadRole) await check.member.roles.add(role, String(reason || '').slice(0, 512)) }
  catch { return { status: 'actionFailed' } }
  const entry = {
    guild: guild.id, user: targetId, role: role.id, timestamp: Date.now(),
    mutetime: duration, channel: channelId || '', reason: String(reason || '').slice(0, 512),
  }
  try { await saveRoleMute(client, entry) }
  catch {
    if (!alreadyHadRole) {
      try { await check.member.roles.remove(role, 'No se pudo guardar el silencio') }
      catch { return { status: 'rollbackFailed' } }
    }
    return { status: 'persistenceFailed' }
  }
  return { status: 'applied', member: check.member, mode: 'role', duration, entry }
}

async function applyTimeoutMuteUnlocked(client, { guild, actorId, targetId, duration, reason }) {
  if (!Number.isSafeInteger(duration) || duration < 1 || duration > MAX_TIMEOUT)
    return { status: 'invalidDuration' }
  const check = await access(client, guild, actorId, targetId, 'mute', PermissionFlagsBits.ModerateMembers)
  if (check.status !== 'allowed') return check
  if (!check.member.moderatable) return { status: 'hierarchy' }
  try { await check.member.timeout(duration, String(reason || '').slice(0, 512)) }
  catch { return { status: 'actionFailed' } }
  return { status: 'applied', member: check.member, mode: 'timeout', duration }
}

async function liftMuteUnlocked(client, { guild, actorId, targetId, reason }) {
  const record = entries(client).find(item => item && item.guild === guild.id && item.user === targetId)
  const settings = client.settings.get(guild.id, 'mute')
  let role
  try { await guild.roles.fetch(); role = record?.role ? guild.roles.cache.get(record.role) : configuredRole(guild, settings) }
  catch { return { status: 'accessUnconfirmed' } }
  const check = await access(client, guild, actorId, targetId, 'unmute', null)
  if (check.status !== 'allowed') return check
  if (role && check.member.roles.cache.has(role.id)) {
    if (!check.bot.permissions.has(PermissionFlagsBits.ManageRoles)) return { status: 'botPermission' }
    if (role.position >= check.bot.roles.highest.position || !check.member.manageable) return { status: 'hierarchy' }
    try { await check.member.roles.remove(role, String(reason || '').slice(0, 512)) }
    catch { return { status: 'actionFailed' } }
    try { await removeMemberMutes(client, guild.id, targetId) }
    catch {
      try { await check.member.roles.add(role, 'No se pudo guardar la retirada del silencio') }
      catch { return { status: 'rollbackFailed' } }
      return { status: 'persistenceFailed' }
    }
    return { status: 'applied', member: check.member, mode: 'role' }
  }
  if (check.member.communicationDisabledUntilTimestamp > Date.now()) {
    if (!check.bot.permissions.has(PermissionFlagsBits.ModerateMembers) || !check.member.moderatable)
      return { status: 'botPermission' }
    try { await check.member.timeout(null, String(reason || '').slice(0, 512)) }
    catch { return { status: 'actionFailed' } }
    return { status: 'applied', member: check.member, mode: 'timeout' }
  }
  if (record) {
    try { await removeMemberMutes(client, guild.id, targetId) }
    catch { return { status: 'persistenceFailed' } }
  }
  return { status: 'notMuted' }
}

const applyRoleMute = (client, input) => withMemberMute(input.guild.id, input.targetId,
  () => applyRoleMuteUnlocked(client, input))
const applyTimeoutMute = (client, input) => withMemberMute(input.guild.id, input.targetId,
  () => applyTimeoutMuteUnlocked(client, input))
const liftMute = (client, input) => withMemberMute(input.guild.id, input.targetId,
  () => liftMuteUnlocked(client, input))

const working = new Set()
const keyOf = entry => [entry.guild, entry.user, entry.role, entry.timestamp].join(':')
const expired = (entry, now) => entry && Number.isSafeInteger(entry.timestamp) &&
  Number.isSafeInteger(entry.mutetime) && entry.mutetime > 0 && entry.timestamp + entry.mutetime <= now

async function reapplyRoleMute(client, member) {
  await withMemberMute(member.guild.id, member.id, async () => {
    const now = Date.now()
    for (const entry of entries(client)) {
      if (!entry || entry.guild !== member.guild.id || entry.user !== member.id || expired(entry, now)) continue
      if (!member.roles.cache.has(entry.role)) {
        try { await member.roles.add(entry.role, 'Restaurar silencio activo') }
        catch (error) { console.error('[Mute] Could not restore role:', error.message) }
      }
    }
  })
}

async function processExpiredRoleMutes(client, now = Date.now()) {
  for (const entry of entries(client)) {
    if (!expired(entry, now)) continue
    const key = keyOf(entry)
    if (working.has(key)) continue
    working.add(key)
    try {
      let notice
      await withMemberMute(entry.guild, entry.user, async () => {
        if (!entries(client).some(current => sameEntry(current, entry) && expired(current, Date.now()))) return
        const guild = client.guilds.cache.get(entry.guild)
        if (!guild) return
        let member
        try { member = await guild.members.fetch({ user: entry.user, force: true }) }
        catch (error) {
          if (error.code !== 10007) throw error
        }
        if (member?.roles.cache.has(entry.role)) {
          await member.roles.remove(entry.role, 'Silencio temporal vencido')
        }
        const removed = await removeRoleMute(client, entry)
        if (removed && member) notice = { guild, member }
      })
      if (notice) {
        void emitModerationLog(client, {
          guildId: entry.guild, kind: 'roleUnmuted',
          userId: entry.user, user: notice.member.user, actorId: client.user?.id, origin: 'scheduler',
        })
        const channel = entry.channel && await notice.guild.channels.fetch(entry.channel).catch(() => null)
        if (channel?.isTextBased?.()) {
          await channel.send({ content: 'Silencio temporal retirado: ' + entry.user, allowedMentions: { parse: [] } }).catch(() => {})
        }
      }
    } catch (error) {
      console.error('[Mute] Expiry retry pending:', error.message)
    } finally {
      working.delete(key)
    }
  }
}

module.exports = { applyRoleMute, applyTimeoutMute, liftMute, parseDuration, MAX_TIMEOUT, reapplyRoleMute, processExpiredRoleMutes, expired }
