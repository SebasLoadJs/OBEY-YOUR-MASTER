const { PermissionFlagsBits: F } = require('discord.js')
const { localeFor, t } = require('../../../../handlers/i18n')
const { parseQueuePosition } = require('../../../../handlers/music/queue-position')
const { commandDenial } = require('../../../../handlers/music/permissions')
const obeyUi = require('../../../../handlers/assets/system')
const { fx, err, E } = require('../vistas/respuestas')
const accessDenied = () => Object.assign(Error('jump_access_denied'), { code: 'music_jump_access' })

async function authorizeJump(client, context, voiceId) {
  const guild = context.guild, actor = context.user || context.author
  if (guild.available === false) throw accessDenied()
  const [member, bot, voice, text] = await Promise.all([
    guild.members.fetch({ user: actor.id, force: true }), guild.members.fetchMe({ force: true }),
    guild.channels.fetch(voiceId, { force: true }), guild.channels.fetch(context.channelId || context.channel.id, { force: true }),
  ])
  if (member?.id !== actor.id || member.guild?.id !== guild.id || member.user?.bot || member.voice?.channelId !== voiceId ||
      voice?.id !== voiceId || voice.guildId !== guild.id || !voice.isVoiceBased?.() || bot?.id !== client.user.id || bot.guild?.id !== guild.id) throw accessDenied()
  if (!voice.permissionsFor(member)?.has([F.ViewChannel, F.Connect]) || !voice.permissionsFor(bot)?.has([F.ViewChannel, F.Connect, F.Speak]) ||
      text?.id !== (context.channelId || context.channel.id) || text.guildId !== guild.id || !text.permissionsFor(member)?.has([F.ViewChannel, F.SendMessages]) ||
      !text.permissionsFor(bot)?.has([F.ViewChannel, F.SendMessages, F.EmbedLinks])) throw accessDenied()
  if (client.settings.get(guild.id, 'MUSIC') === false) throw accessDenied()
  if (client.music.getState(guild.id).voiceChannelId !== voiceId || bot.voice?.channelId !== voiceId) throw accessDenied()
  if (commandDenial(client, member, 'jump', client.music.getState(guild.id).currentTrack, { checkDj: true })) throw accessDenied()
}

async function runJump(client, context, input, { slash = false } = {}) {
  const guildId = context.guild.id, tr = (key, variables) => t(localeFor(client, guildId), 'music.' + key, variables)
  const state = client.music?.getState(guildId), epoch = state?.stopRequestEpoch || 0, position = parseQueuePosition(input), voiceId = state?.voiceChannelId
  const expected = { track: state?.currentTrack, playbackId: state?.playbackId || null, target: state?.queue[position - 1] }
  let waiting, acknowledged = false
  const edit = payload => slash ? acknowledged ? context.editReply(payload) : context.reply({ ...payload, ephemeral: true })
    : waiting ? waiting.edit(payload) : context.reply(payload)
  try {
    if (!Number.isSafeInteger(position) || !expected.target) throw Object.assign(Error('invalid'), { code: 'music_jump_invalid' })
    if (!expected.track) throw Object.assign(Error('no_track'), { code: 'music_jump_no_track' })
    if (slash) { await context.deferReply(); acknowledged = true }
    else waiting = await context.reply({ content: tr('controlLoading'), allowedMentions: { parse: [] } })
    if (client._shuttingDown || client.music.getState(guildId) !== state || state.stopRequested || (state.stopRequestEpoch || 0) !== epoch) throw Object.assign(Error('cancelled'), { code: 'music_playback_cancelled' })
    const result = await client.music.jump(guildId, position, { expected, authorize: () => authorizeJump(client, context, voiceId) })
    if (result !== true) throw Error('jump_unconfirmed')
    const title = (expected.target.info || expected.target).title || '?'
    return await edit({ content: '', embeds: [fx(E.skip, obeyUi.limit(tr('jumped', { title, position }), 3900))], allowedMentions: { parse: [] } })
  } catch (error) {
    const keys = { music_jump_invalid: 'jumpInvalid', music_queue_changed: 'jumpChanged', music_playback_cancelled: 'controlCancelled',
      music_jump_access: 'priorityDenied', music_jump_no_track: 'noCurrentTrack' }
    return edit({ content: '', embeds: [err(tr(keys[error?.code] || 'controlFailed'))], allowedMentions: { parse: [] } }).catch(() => {})
  }
}
module.exports = { runJump }
