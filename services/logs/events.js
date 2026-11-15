const { AuditLogEvent, escapeMarkdown } = require('discord.js')
const { createHash, randomUUID } = require('node:crypto')
const { validId, userSnapshot, messageSnapshot, timeoutValue } = require('./snapshots')
const { canObserveModerationAudit } = require('./policy')

const field = (key, value) => ({ key, value: String(value ?? '—').slice(0, 1000) })
const label = value => `${escapeMarkdown(String(value?.globalName || value?.username || value?.name || '—')).slice(0, 180)}${value?.id ? ` · \`${value.id}\`` : ''}`
const date = value => Number.isFinite(Number(value)) && Number(value) > 0 ? `<t:${Math.floor(Number(value) / 1000)}:f>` : '—'

function formatAttachments(attachments) {
  const items = [...(attachments?.values?.() || [])]
  if (!items.length) return []
  return items.slice(0, 10).map(att => ({ name: att.name || att.id || 'archivo', url: att.url || att.proxyURL }))
}

function attachLogEvents(client, service) {
  const listeners = []
  const seenAuditEntries = new Map()
  const hasAudit = guild => canObserveModerationAudit(client, guild)

  function trackAuditSeen(guildId, entryId) {
    const key = guildId + ':' + entryId
    if (seenAuditEntries.has(key)) return false
    seenAuditEntries.set(key, Date.now())
    for (const [id, time] of seenAuditEntries) {
      if (seenAuditEntries.size > 2000 || time < Date.now() - 300000) seenAuditEntries.delete(id)
      else break
    }
    return true
  }

  async function resolveAudit(guild, types, targetId, { matcher, maxAgeMs = 10000, retry = true, includeChanges = false } = {}) {
    if (!guild || !hasAudit(guild) || typeof guild.fetchAuditLogs !== 'function') return {}
    const list = Array.isArray(types) ? types : [types]
    const findMatch = async () => {
      const cutoff = Date.now() - maxAgeMs
      for (const type of list) {
        try {
          const fetched = await guild.fetchAuditLogs({ type, limit: 5 })
          const entry = fetched?.entries?.find(item =>
            Number(item.createdTimestamp || 0) >= cutoff &&
            (!targetId || item.targetId === targetId || item.target?.id === targetId) &&
            (!matcher || matcher(item))
          )
          if (entry) {
            return {
              actorId: validId(entry.executorId) ? entry.executorId : undefined,
              auditEntryId: validId(entry.id) ? entry.id : undefined,
              reason: entry.reason || undefined,
              ...(includeChanges ? {
                target: entry.target || undefined,
                targetId: validId(entry.targetId) ? entry.targetId : entry.target?.id,
                changes: Array.isArray(entry.changes) ? entry.changes : [],
              } : {}),
            }
          }
        } catch { /* fallback cleanly without dropping the event */ }
      }
      return null
    }
    const first = await findMatch()
    if (first) return first
    if (!retry) return {}
    await new Promise(resolve => setTimeout(resolve, 600))
    return (await findMatch()) || {}
  }

  const emit = (guild, category, kind, fields, extra = {}) => {
    if (!guild?.id) return
    void service.emit({ guildId: guild.id, category, kind, fields, ...extra }).catch(() =>
      console.warn(JSON.stringify({ event: 'guild_log_capture_failed', entryPoint: 'gateway', requestId: randomUUID(), code: 'delivery_pipeline_failed' }))
    )
  }

  const on = (event, run) => {
    const listener = (...args) => {
      Promise.resolve().then(() => run(...args)).catch(() =>
        console.warn(JSON.stringify({ event: 'guild_log_capture_failed', entryPoint: event, requestId: randomUUID(), code: 'partial_or_invalid_event' }))
      )
    }
    client.on(event, listener)
    listeners.push([event, listener])
  }

  const channelEvent = (channel, kind, fields, extra = {}) =>
    emit(channel?.guild, 'server', kind, fields, { sourceChannelId: channel.id, requiresActor: true, ...extra })

  // ─── Channels ──────────────────────────────────────────────────────────────
  on('channelCreate', async channel => {
    const audit = await resolveAudit(channel.guild, AuditLogEvent.ChannelCreate, channel.id)
    channelEvent(channel, 'channelCreated', [field('channel', `<#${channel.id}> (${label(channel)})`), field('type', channel.type)], audit)
  })

  on('channelDelete', async channel => {
    const audit = await resolveAudit(channel.guild, AuditLogEvent.ChannelDelete, channel.id)
    channelEvent(channel, 'channelDeleted', [field('channel', label(channel)), field('type', channel.type)], audit)
  })

  on('channelPinsUpdate', channel => {
    if (!channel?.guild) return
    channelEvent(channel, 'pinsChanged', [field('channel', `<#${channel.id}> (${label(channel)})`)], { requiresActor: false })
  })

  on('channelUpdate', async (before, after) => {
    if (!after?.guild) return
    const changed = []
    if (before.name !== after.name) changed.push(['channelRenamed', [field('channel', `<#${after.id}>`), field('before', label(before)), field('after', label(after))]])
    if (before.type !== after.type) changed.push(['channelTypeChanged', [field('channel', `<#${after.id}>`), field('before', before.type), field('after', after.type)]])
    if (before.topic !== after.topic) changed.push(['channelTopicChanged', [field('channel', `<#${after.id}>`), field('before', before.topic || '—'), field('after', after.topic || '—')]])
    if (before.rateLimitPerUser !== after.rateLimitPerUser) changed.push(['channelSlowmodeChanged', [field('channel', `<#${after.id}>`), field('before', `${before.rateLimitPerUser || 0}s`), field('after', `${after.rateLimitPerUser || 0}s`)]])
    if (Boolean(before.nsfw) !== Boolean(after.nsfw)) changed.push(['channelNsfwChanged', [field('channel', `<#${after.id}>`), field('before', before.nsfw ? 'NSFW' : 'SFW'), field('after', after.nsfw ? 'NSFW' : 'SFW')]])
    if (before.parentId !== after.parentId) changed.push(['channelCategoryChanged', [field('channel', `<#${after.id}>`), field('before', before.parentId ? `<#${before.parentId}>` : '—'), field('after', after.parentId ? `<#${after.parentId}>` : '—')]])
    const beforePerms = [...(before.permissionOverwrites?.cache?.values() || [])].map(o => `${o.id}:${o.allow.bitfield}:${o.deny.bitfield}`).sort().join(',')
    const afterPerms = [...(after.permissionOverwrites?.cache?.values() || [])].map(o => `${o.id}:${o.allow.bitfield}:${o.deny.bitfield}`).sort().join(',')
    if (beforePerms !== afterPerms) changed.push(['channelPermissionsChanged', [field('channel', `<#${after.id}>`), field('details', label(after))]])
    if (!changed.length) return
    const audit = await resolveAudit(after.guild, [AuditLogEvent.ChannelUpdate, AuditLogEvent.ChannelOverwriteUpdate, AuditLogEvent.ChannelOverwriteCreate, AuditLogEvent.ChannelOverwriteDelete], after.id)
    for (const [kind, fields] of changed) channelEvent(after, kind, fields, audit)
  })

  // ─── Threads ───────────────────────────────────────────────────────────────
  on('threadCreate', async thread => {
    const audit = await resolveAudit(thread.guild, AuditLogEvent.ThreadCreate, thread.id)
    const actorId = audit.actorId || (validId(thread.ownerId) ? thread.ownerId : undefined)
    emit(thread.guild, 'server', 'threadCreated', [field('channel', thread.parentId ? `<#${thread.parentId}>` : '—'), field('details', `<#${thread.id}> (${label(thread)})`)],
      { sourceChannelId: thread.parentId || thread.id, requiresActor: true, ...audit, actorId })
  })

  on('threadDelete', async thread => {
    const audit = await resolveAudit(thread.guild, AuditLogEvent.ThreadDelete, thread.id)
    emit(thread.guild, 'server', 'threadDeleted', [field('channel', thread.parentId ? `<#${thread.parentId}>` : '—'), field('details', label(thread))],
      { sourceChannelId: thread.parentId || thread.id, requiresActor: true, ...audit })
  })

  on('threadUpdate', async (before, after) => {
    const changes = []
    if (before.name !== after.name) changes.push(`Nombre: ${before.name} → ${after.name}`)
    if (Boolean(before.archived) !== Boolean(after.archived)) changes.push(`Archivado: ${Boolean(before.archived)} → ${Boolean(after.archived)}`)
    if (Boolean(before.locked) !== Boolean(after.locked)) changes.push(`Bloqueado: ${Boolean(before.locked)} → ${Boolean(after.locked)}`)
    if (!changes.length) return
    const audit = await resolveAudit(after.guild, AuditLogEvent.ThreadUpdate, after.id)
    emit(after.guild, 'server', 'threadUpdated', [field('channel', after.parentId ? `<#${after.parentId}>` : '—'), field('details', `<#${after.id}> · ${changes.join(' | ')}`)],
      { sourceChannelId: after.parentId || after.id, requiresActor: true, ...audit })
  })

  // ─── Emojis & Stickers ─────────────────────────────────────────────────────
  for (const [event, kind, auditType] of [
    ['emojiCreate', 'emojiCreated', AuditLogEvent.EmojiCreate],
    ['emojiDelete', 'emojiDeleted', AuditLogEvent.EmojiDelete],
  ]) {
    on(event, async emoji => {
      const audit = await resolveAudit(emoji.guild, auditType, emoji.id)
      emit(emoji.guild, 'server', kind, [field('emoji', label(emoji))], { requiresActor: true, ...audit })
    })
  }

  on('emojiUpdate', async (before, after) => {
    if (before.name === after.name) return
    const audit = await resolveAudit(after.guild, AuditLogEvent.EmojiUpdate, after.id)
    emit(after.guild, 'server', 'emojiRenamed', [field('before', label(before)), field('after', label(after))], { requiresActor: true, ...audit })
  })

  for (const [event, kind, auditType] of [
    ['stickerCreate', 'stickerCreated', AuditLogEvent.StickerCreate],
    ['stickerDelete', 'stickerDeleted', AuditLogEvent.StickerDelete],
  ]) {
    on(event, async sticker => {
      if (!sticker.guild) return
      const audit = await resolveAudit(sticker.guild, auditType, sticker.id)
      emit(sticker.guild, 'server', kind, [field('details', label(sticker))], { requiresActor: true, ...audit })
    })
  }

  on('stickerUpdate', async (before, after) => {
    if (!after.guild || (before.name === after.name && before.description === after.description)) return
    const audit = await resolveAudit(after.guild, AuditLogEvent.StickerUpdate, after.id)
    emit(after.guild, 'server', 'stickerUpdated', [field('before', label(before)), field('after', label(after))], { requiresActor: true, ...audit })
  })

  // ─── Roles ─────────────────────────────────────────────────────────────────
  for (const [event, kind, auditType] of [
    ['roleCreate', 'roleCreated', AuditLogEvent.RoleCreate],
    ['roleDelete', 'roleDeleted', AuditLogEvent.RoleDelete],
  ]) {
    on(event, async role => {
      const audit = await resolveAudit(role.guild, auditType, role.id)
      emit(role.guild, 'server', kind, [field('details', label(role))], { requiresActor: true, ...audit })
    })
  }

  on('roleUpdate', async (before, after) => {
    const updates = []
    if (before.name !== after.name) updates.push(['roleRenamed', [field('before', label(before)), field('after', label(after))]])
    if (before.color !== after.color) updates.push(['roleColorChanged', [field('details', `<@&${after.id}> (${label(after)})`), field('before', before.hexColor || before.color), field('after', after.hexColor || after.color)]])
    if (before.permissions?.bitfield !== after.permissions?.bitfield) updates.push(['rolePermissionsChanged', [field('details', `<@&${after.id}> (${label(after)})`), field('before', before.permissions?.bitfield), field('after', after.permissions?.bitfield)]])
    if (!updates.length) return
    const audit = await resolveAudit(after.guild, AuditLogEvent.RoleUpdate, after.id)
    for (const [kind, fields] of updates) emit(after.guild, 'server', kind, fields, { requiresActor: true, ...audit })
  })

  // ─── Members ───────────────────────────────────────────────────────────────
  on('guildMemberAdd', member => {
    emit(member.guild, 'members', member.user?.bot ? 'botAdded' : 'memberJoined',
      [field('user', label(member.user || member)), field('accountCreated', date(member.user?.createdTimestamp))],
      { subject: userSnapshot(member.user, member.id), partial: !member.user })
  })

  on('guildMemberRemove', async member => {
    const roles = [...(member.roles?.cache?.values?.() || [])].filter(r => r.id !== member.guild?.id).slice(0, 15).map(r => `<@&${r.id}>`)
    const fields = [field('user', label(member.user || member))]
    if (roles.length) fields.push(field('details', roles.join(', ')))
    emit(member.guild, 'members', 'memberLeft', fields, { subject: userSnapshot(member.user, member.id), partial: !member.user })
    // Fallback kick detection if guildAuditLogEntryCreate was delayed or omitted
    const kickAudit = await resolveAudit(member.guild, AuditLogEvent.MemberKick, member.id, { maxAgeMs: 5000 })
    if (kickAudit.auditEntryId && trackAuditSeen(member.guild.id, kickAudit.auditEntryId)) {
      emit(member.guild, 'moderation', 'kicked', [field('user', `<@${member.id}>`), field('reason', kickAudit.reason)],
        { requiresActor: true, ...kickAudit, subject: userSnapshot(member.user, member.id), origin: 'audit' })
    }
  })

  on('guildMemberUpdate', async (before, after) => {
    const oldRoles = [...(before.roles?.cache?.keys() || [])], newRoles = [...(after.roles?.cache?.keys() || [])]
    let added = newRoles.filter(id => !oldRoles.includes(id)), removed = oldRoles.filter(id => !newRoles.includes(id))
    if (added.length || removed.length || before.partial) {
      const rawAudit = await resolveAudit(after.guild, AuditLogEvent.MemberRoleUpdate, after.id, { includeChanges: Boolean(before.partial) })
      const { changes, target, targetId, ...audit } = rawAudit
      let hasAuditRoles = false
      if (before.partial && Array.isArray(changes) && changes.length) {
        const fromAudit = key => changes.filter(c => c.key === key && Array.isArray(c.new)).flatMap(c => c.new.map(r => r.id).filter(Boolean))
        const auditAdded = fromAudit('$add'), auditRemoved = fromAudit('$remove')
        if (auditAdded.length || auditRemoved.length) {
          added = auditAdded
          removed = auditRemoved
          hasAuditRoles = true
        }
      }
      if (added.length || removed.length) {
        const showDiff = (!before.partial && !after.partial) || hasAuditRoles
        emit(after.guild, 'members', 'memberRolesChanged', [field('user', label(after.user || after)),
          ...(showDiff ? [field('rolesAdded', added.slice(0, 20).map(id => `<@&${id}>`).join(', ') || '—'), field('rolesRemoved', removed.slice(0, 20).map(id => `<@&${id}>`).join(', ') || '—')] : [])],
          { requiresActor: true, ...audit, subject: userSnapshot(after.user, after.id), partial: (before.partial || after.partial) && !hasAuditRoles })
      }
    }
    if (!before.partial && before.nickname !== after.nickname) {
      const audit = await resolveAudit(after.guild, AuditLogEvent.MemberUpdate, after.id)
      emit(after.guild, 'members', 'memberNicknameChanged', [field('user', label(after.user || after)), field('before', before.nickname || '—'), field('after', after.nickname || '—')],
        { ...audit, subject: userSnapshot(after.user, after.id) })
    }
    if (!before.partial && Boolean(before.premiumSinceTimestamp) !== Boolean(after.premiumSinceTimestamp)) {
      emit(after.guild, 'members', after.premiumSinceTimestamp ? 'memberBoosted' : 'memberUnboosted',
        [field('user', label(after.user || after)), field('details', `Boosts del servidor: ${after.guild?.premiumSubscriptionCount ?? '—'}`)],
        { subject: userSnapshot(after.user, after.id) })
    }
    if (!hasAudit(after.guild) && before.communicationDisabledUntilTimestamp !== after.communicationDisabledUntilTimestamp) {
      emit(after.guild, 'moderation', 'timeoutChanged', [field('user', label(after.user || after))],
        { requiresActor: true, subject: userSnapshot(after.user, after.id), timeout: { before: timeoutValue(before.communicationDisabledUntilTimestamp), after: timeoutValue(after.communicationDisabledUntilTimestamp) }, partial: before.partial || after.partial })
    }
  })

  // ─── Moderation & Audit Log ────────────────────────────────────────────────
  for (const [event, kind, auditType] of [
    ['guildBanAdd', 'banned', AuditLogEvent.MemberBanAdd],
    ['guildBanRemove', 'unbanned', AuditLogEvent.MemberBanRemove],
  ]) {
    on(event, async ban => {
      if (hasAudit(ban.guild)) {
        const audit = await resolveAudit(ban.guild, auditType, ban.user?.id, { maxAgeMs: 5000 })
        if (audit.auditEntryId && !trackAuditSeen(ban.guild.id, audit.auditEntryId)) return
        emit(ban.guild, 'moderation', kind, [field('user', label(ban.user)), field('reason', audit.reason || ban.reason)],
          { requiresActor: true, ...audit, subject: userSnapshot(ban.user), partial: !ban.user })
        return
      }
      emit(ban.guild, 'moderation', kind, [field('user', label(ban.user)), field('reason', ban.reason)],
        { requiresActor: true, subject: userSnapshot(ban.user), partial: !ban.user })
    })
  }

  on('guildAuditLogEntryCreate', (entry, guild) => {
    if (!validId(entry.id) || !validId(entry.targetId)) return
    const kind = { [AuditLogEvent.MemberKick]: 'kicked', [AuditLogEvent.MemberBanAdd]: 'banned', [AuditLogEvent.MemberBanRemove]: 'unbanned' }[entry.action]
    const change = entry.action === AuditLogEvent.MemberUpdate && entry.changes?.find(item => item.key === 'communication_disabled_until')
    if (!kind && !change) return
    if (!trackAuditSeen(guild.id, entry.id)) return
    emit(guild, 'moderation', kind || 'timeoutChanged', [field('user', `<@${entry.targetId}>`), field('reason', entry.reason)],
      { requiresActor: true, actorId: validId(entry.executorId) ? entry.executorId : undefined, subject: userSnapshot(entry.target?.id === entry.targetId ? entry.target : undefined, entry.targetId),
        auditEntryId: entry.id, occurredAt: Number.isFinite(entry.createdTimestamp) ? new Date(entry.createdTimestamp) : undefined, origin: 'audit',
        ...(change ? { timeout: { before: timeoutValue(change.old), after: timeoutValue(change.new) } } : {}) })
  })

  // ─── Messages ──────────────────────────────────────────────────────────────
  on('messageDelete', async message => {
    if (!message.guild || message.author?.id === client.user?.id) return
    const rawAudit = await resolveAudit(message.guild, AuditLogEvent.MessageDelete, message.author?.id || null, {
      matcher: e => !e.extra?.channel?.id || e.extra.channel.id === message.channelId,
      maxAgeMs: 8000,
      includeChanges: !message.author,
    })
    const { target, targetId, changes, ...audit } = rawAudit
    const recoveredAuthor = message.author || target || (targetId ? { id: targetId } : null)
    const fallbackContent = typeof message.content === 'string' && message.content.trim()
      ? message.content.slice(0, 1000)
      : [
          message.embeds?.length ? `[${message.embeds.length} embed(s)${message.embeds[0]?.title ? `: ${message.embeds[0].title}` : ''}]` : '',
          message.stickers?.size ? `[Sticker: ${[...message.stickers.values()].map(s => s.name).join(', ')}]` : '',
        ].filter(Boolean).join(' ').slice(0, 1000) || undefined
    const baseSnapshot = messageSnapshot(message, true)
    const subject = baseSnapshot.subject || (recoveredAuthor?.id ? userSnapshot(recoveredAuthor.username ? recoveredAuthor : null, recoveredAuthor.id) : undefined)
    emit(message.guild, 'messages', 'messageDeleted',
      [field('user', label(recoveredAuthor)), field('channel', `<#${message.channelId}>`), field('id', message.id), field('attachments', message.attachments?.size || 0)],
      { ...baseSnapshot, ...(subject ? { subject } : {}), sourceChannelId: message.channelId, message: true,
        partial: (message.partial || !message.author) && !fallbackContent && !recoveredAuthor?.id,
        attachmentsList: formatAttachments(message.attachments),
        ...(audit.actorId ? { actorId: audit.actorId, auditEntryId: audit.auditEntryId } : {}),
        content: { current: fallbackContent } })
  })

  on('messageDeleteBulk', async messages => {
    const first = messages.first()
    if (!first?.guild) return
    const audit = await resolveAudit(first.guild, AuditLogEvent.MessageBulkDelete, first.channelId, { maxAgeMs: 6000 })
    emit(first.guild, 'messages', 'messagesDeleted', [field('channel', `<#${first.channelId}>`), field('count', messages.size)],
      { sourceChannelId: first.channelId, message: true, ...(audit.actorId ? { requiresActor: true, ...audit } : {}) })
  })

  on('messageUpdate', (before, after) => {
    if (!after.guild || before.author?.bot || after.author?.bot) return
    const changedText = typeof before.content === 'string' && typeof after.content === 'string' && before.content !== after.content
    const attachmentsChanged = before.attachments && after.attachments && [...before.attachments.keys()].join(',') !== [...after.attachments.keys()].join(',')
    const partialEdit = (before.partial || after.partial) && after.editedTimestamp && before.editedTimestamp !== after.editedTimestamp
    if (!changedText && !attachmentsChanged && !partialEdit) return
    emit(after.guild, 'messages', attachmentsChanged && !changedText ? 'attachmentsChanged' : 'messageEdited',
      [field('user', label(after.author)), field('channel', `<#${after.channelId}>`), field('id', after.id), field('attachments', after.attachments?.size || 0)],
      { ...messageSnapshot(after), sourceChannelId: after.channelId, message: true, partial: before.partial || after.partial,
        attachmentsList: formatAttachments(after.attachments),
        content: { before: typeof before.content === 'string' ? before.content.slice(0, 1000) : undefined, after: typeof after.content === 'string' ? after.content.slice(0, 1000) : undefined } })
  })

  // ─── Voice ─────────────────────────────────────────────────────────────────
  on('voiceStateUpdate', async (before, after) => {
    const userField = field('user', label(after.member?.user || { id: after.id }))
    const subject = userSnapshot(after.member?.user, after.id)
    if (before.channelId !== after.channelId) {
      const fields = [userField]
      if (before.channelId) fields.push(field('from', `<#${before.channelId}>`))
      if (after.channelId) fields.push(field('to', `<#${after.channelId}>`))
      emit(after.guild, 'voice', !before.channelId ? 'voiceJoined' : !after.channelId ? 'voiceLeft' : 'voiceMoved', fields,
        { subject, sourceChannelId: after.channelId || before.channelId, additionalSourceChannelIds: before.channelId && after.channelId ? [before.channelId] : [], partial: !after.member })
    }
    if (Boolean(before.serverMute) !== Boolean(after.serverMute)) {
      const audit = await resolveAudit(after.guild, AuditLogEvent.MemberUpdate, after.id)
      emit(after.guild, 'voice', after.serverMute ? 'voiceServerMuted' : 'voiceServerUnmuted',
        [userField, field('channel', after.channelId ? `<#${after.channelId}>` : '—')],
        { subject, sourceChannelId: after.channelId || undefined, requiresActor: true, ...audit })
    }
    if (Boolean(before.serverDeaf) !== Boolean(after.serverDeaf)) {
      const audit = await resolveAudit(after.guild, AuditLogEvent.MemberUpdate, after.id)
      emit(after.guild, 'voice', after.serverDeaf ? 'voiceServerDeafened' : 'voiceServerUndeafened',
        [userField, field('channel', after.channelId ? `<#${after.channelId}>` : '—')],
        { subject, sourceChannelId: after.channelId || undefined, requiresActor: true, ...audit })
    }
  })

  // ─── Guild, Webhooks, Invites, Scheduled Events, AutoMod ───────────────────
  on('guildUpdate', async (before, after) => {
    const updates = []
    if (before.name !== after.name) updates.push(['guildRenamed', [field('before', label(before)), field('after', label(after))]])
    if (before.verificationLevel !== after.verificationLevel) updates.push(['guildSettingsChanged', [field('before', before.verificationLevel), field('after', after.verificationLevel)]])
    if (before.icon !== after.icon || before.banner !== after.banner) updates.push(['guildAssetsChanged', [field('details', `${before.icon !== after.icon ? 'Icono' : ''} ${before.banner !== after.banner ? 'Banner' : ''}`.trim())]])
    if (before.ownerId !== after.ownerId) updates.push(['guildOwnerChanged', [field('before', `<@${before.ownerId}>`), field('after', `<@${after.ownerId}>`)]])
    if (!updates.length) return
    const audit = await resolveAudit(after, AuditLogEvent.GuildUpdate, after.id)
    for (const [kind, fields] of updates) emit(after, 'server', kind, fields, { requiresActor: true, ...audit })
  })

  on('webhooksUpdate', async channel => {
    const audit = await resolveAudit(channel.guild, [AuditLogEvent.WebhookCreate, AuditLogEvent.WebhookUpdate, AuditLogEvent.WebhookDelete], null)
    channelEvent(channel, 'webhooksChanged', [field('channel', `<#${channel.id}> (${label(channel)})`)], audit)
  })

  for (const [event, kind, auditType] of [
    ['inviteCreate', 'inviteCreated', AuditLogEvent.InviteCreate],
    ['inviteDelete', 'inviteDeleted', AuditLogEvent.InviteDelete],
  ]) {
    on(event, async invite => {
      const reference = typeof invite.code === 'string' ? createHash('sha256').update(invite.code).digest('hex').slice(0, 12) : '—'
      const audit = await resolveAudit(invite.guild, auditType, null)
      const actorId = audit.actorId || (kind === 'inviteCreated' && validId(invite.inviterId) ? invite.inviterId : undefined)
      emit(invite.guild, 'server', kind, [field('channel', invite.channel?.id ? `<#${invite.channel.id}>` : '—'), field('id', reference)],
        { sourceChannelId: invite.channel?.id, requiresActor: true, ...audit, actorId })
    })
  }

  for (const [event, kind, auditType] of [
    ['guildScheduledEventCreate', 'scheduledEventCreated', AuditLogEvent.GuildScheduledEventCreate],
    ['guildScheduledEventUpdate', 'scheduledEventUpdated', AuditLogEvent.GuildScheduledEventUpdate],
    ['guildScheduledEventDelete', 'scheduledEventDeleted', AuditLogEvent.GuildScheduledEventDelete],
  ]) {
    on(event, async (...args) => {
      const scheduled = args.length > 1 ? args[1] : args[0]
      if (!scheduled?.guild) return
      const audit = await resolveAudit(scheduled.guild, auditType, scheduled.id)
      emit(scheduled.guild, 'server', kind, [field('details', scheduled.name || '—'), field('channel', scheduled.channelId ? `<#${scheduled.channelId}>` : 'Externo')],
        { requiresActor: true, ...audit, actorId: audit.actorId || scheduled.creatorId })
    })
  }

  on('autoModerationActionExecution', execution => {
    if (!execution?.guild) return
    emit(execution.guild, 'moderation', 'autoModAction',
      [field('user', `<@${execution.userId}>`), field('channel', execution.channelId ? `<#${execution.channelId}>` : '—'), field('reason', execution.ruleTriggerType != null ? `Regla AutoMod (${execution.ruleTriggerType})` : 'AutoMod')],
      { sourceChannelId: execution.channelId || undefined, subject: userSnapshot(execution.guild.members?.cache?.get(execution.userId)?.user, execution.userId) })
  })

  on('guildDelete', guild => {
    if (guild?.id && guild.available !== false) {
      service.forget(guild.id)
      for (const key of seenAuditEntries.keys()) if (key.startsWith(guild.id + ':')) seenAuditEntries.delete(key)
    }
  })

  return () => {
    for (const [event, listener] of listeners) client.off(event, listener)
    seenAuditEntries.clear()
  }
}

module.exports = { attachLogEvents }
