const { PermissionFlagsBits: F, EmbedBuilder } = require('discord.js')
const { commandDenial } = require('../../../../handlers/music/permissions')
const { localeFor, t } = require('../../../../handlers/i18n')
const obeyUi = require('../../../../handlers/assets/system')
const { err } = require('../vistas/respuestas')
const { playPriority } = require('../servicios/prioridad')
const denied = reason => Object.assign(Error(reason), { code: 'music_priority_' + reason })

async function authorizePriority(client, context, voiceId, skip) {
  const guild = context.guild, actor = context.user || context.author
  if (guild.available === false) throw denied('denied')
  const [member, bot, voice, text] = await Promise.all([
    guild.members.fetch({ user: actor.id, force: true }), guild.members.fetchMe({ force: true }),
    guild.channels.fetch(voiceId, { force: true }), guild.channels.fetch(context.channelId || context.channel.id, { force: true }),
  ])
  if (member?.id !== actor.id || member.guild?.id !== guild.id || member.user?.bot || member.voice?.channelId !== voiceId ||
      voice?.id !== voiceId || voice.guildId !== guild.id || !voice.isVoiceBased?.()) throw denied('voice')
  if (bot?.id !== client.user.id || bot.guild?.id !== guild.id || !voice.permissionsFor(member)?.has([F.ViewChannel, F.Connect]) ||
      !voice.permissionsFor(bot)?.has([F.ViewChannel, F.Connect, F.Speak])) throw denied('permissions')
  if (text?.id !== (context.channelId || context.channel.id) || text.guildId !== guild.id ||
      !text.permissionsFor(member)?.has([F.ViewChannel, F.SendMessages]) || !text.permissionsFor(bot)?.has([F.ViewChannel, F.SendMessages, F.EmbedLinks])) throw denied('denied')
  if (client.settings.get(guild.id, 'MUSIC') === false) throw denied('disabled')
  if (commandDenial(client, member, skip ? 'playskip' : 'playtop', client.music.getState(guild.id).currentTrack, { checkDj: skip })) throw denied('denied')
}

async function runPriority(client, context, query, { slash = false, skip = false } = {}) {
  const guildId = context.guild.id, locale = localeFor(client, guildId)
  const tr = (key, values) => t(locale, 'music.' + key, values)
  const state = client.music?.getState(guildId), epoch = state?.stopRequestEpoch || 0
  let waiting, acknowledged = false
  const edit = payload => slash ? acknowledged ? context.editReply(payload) : context.reply({ ...payload, ephemeral: true })
    : waiting ? waiting.edit(payload) : context.reply(payload)
  try {
    if (!state) throw denied('unavailable')
    const voiceId = context.member?.voice?.channelId || context.member?.voice?.channel?.id
    if (!voiceId) throw denied('voice')
    if (typeof query !== 'string' || !query.trim()) throw denied('query')
    if (slash) { await context.deferReply(); acknowledged = true }
    else waiting = await context.reply({ content: tr('searchLoading'), allowedMentions: { parse: [] } })
    // Stop can also arrive while Discord acknowledges the command.
    if (client._shuttingDown || client.music.getState(guildId) !== state || state.stopRequested || (state.stopRequestEpoch || 0) !== epoch) throw Object.assign(Error('cancelled'), { code: 'music_playback_cancelled' })
    const result = await playPriority(client, { guildId, voiceChannelId: voiceId, textChannelId: context.channelId || context.channel.id,
      query, requester: context.user || context.author, skip, authorize: () => authorizePriority(client, context, voiceId, skip) })
    const title = (result.track.info || result.track).title || query
    const description = result.isNow ? `${obeyUi.markup('icon.play')} ${tr('playingNow')}: **${title}**`
      : `${obeyUi.markup('icon.arrow-up')} ${tr('priorityQueued', { title })}`
    return await edit({ content: '', embeds: [new EmbedBuilder().setColor(0x57F287).setDescription(obeyUi.limit(description, 4096))], allowedMentions: { parse: [] } })
  } catch (error) {
    const messages = { music_playback_cancelled: 'controlCancelled', music_priority_voice: 'joinVoiceSearch',
      music_priority_permissions: 'searchVoicePermissions', music_priority_disabled: 'searchDisabled',
      music_priority_denied: 'priorityDenied', music_priority_query: 'priorityQueryRequired', music_no_search_results: 'noResultsQuery' }
    return edit({ content: '', embeds: [err(tr(messages[error?.code] || 'controlFailed', { query }))], allowedMentions: { parse: [] } }).catch(() => {})
  }
}
module.exports = { runPriority }
