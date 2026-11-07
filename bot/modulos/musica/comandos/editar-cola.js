const { localeFor, t } = require('../../../../handlers/i18n')
const { parseQueuePosition } = require('../../../../handlers/music/queue-position')
const { authorizeQueueControl } = require('../../../../handlers/music/control-access')
const obeyUi = require('../../../../handlers/assets/system')
const { fx, err, E } = require('../vistas/respuestas')
const failure = code => Object.assign(Error(code), { code })

async function runQueueEdit(client, context, { action, values = [], slash = false }) {
  const guildId = context.guild.id, tr = (key, variables) => t(localeFor(client, guildId), 'music.' + key, variables)
  const methods = { remove: 'remove', move: 'move', clearqueue: 'clearQueue', removedupes: 'removeDuplicates' }
  const state = client.music?.getState(guildId), epoch = state?.stopRequestEpoch || 0, voiceId = state?.voiceChannelId
  const positions = values.map(parseQueuePosition), expected = positions.map(position => state?.queue?.[position - 1])
  const assertCurrent = () => {
    if (client._shuttingDown || client.music.getState(guildId) !== state || state.stopRequested || (state.stopRequestEpoch || 0) !== epoch) throw failure('music_playback_cancelled')
  }
  let waiting, acknowledged = false
  const edit = payload => slash ? acknowledged ? context.editReply(payload) : context.reply({ ...payload, ephemeral: true })
    : waiting ? waiting.edit(payload) : context.reply(payload)
  try {
    if (!state || !Object.hasOwn(methods, action)) throw failure('music_queue_no_track')
    const size = action === 'move' ? 2 : action === 'remove' ? 1 : 0
    if (positions.length !== size || positions.some((position, index) => !Number.isSafeInteger(position) || !expected[index])) throw failure('music_queue_invalid')
    if (slash) { await context.deferReply(); acknowledged = true }
    else waiting = await context.reply({ content: tr('controlLoading'), allowedMentions: { parse: [] } })
    assertCurrent()
    const names = { remove: ['removetrack', 'remove'], removedupes: ['removedupes', 'dedup'] }[action] || action
    const options = { expected, authorize: () => authorizeQueueControl(client, context, voiceId, names) }
    const result = await client.music[methods[action]](guildId, ...positions, options)
    assertCurrent()
    let description, emoji = E.folder
    if (action === 'remove') {
      if (!result || result !== expected[0]) throw failure('music_queue_unconfirmed')
      description = tr('queueRemoved', { title: (result.info || result).title || '?' })
    } else if (action === 'move') {
      if (result !== true) throw failure('music_queue_unconfirmed')
      description = tr('queueMoved', { title: (expected[0].info || expected[0]).title || '?', from: positions[0], to: positions[1] })
    } else {
      if (!Number.isSafeInteger(result) || result < 0) throw failure('music_queue_unconfirmed')
      const labels = action === 'removedupes' ? ['queueDeduplicated', 'queueNoDuplicates'] : ['queueCleared', 'queueAlreadyEmpty']
      description = tr(labels[result ? 0 : 1], { count: result })
    }
    return await edit({ content: '', embeds: [fx(emoji, obeyUi.limit(description, 3900))], allowedMentions: { parse: [] } })
  } catch (error) {
    const keys = { music_queue_invalid: 'jumpInvalid', music_queue_changed: 'jumpChanged', music_playback_cancelled: 'controlCancelled',
      music_control_access: 'priorityDenied', music_queue_no_track: 'noCurrentTrack' }
    return edit({ content: '', embeds: [err(tr(keys[error?.code] || 'controlFailed'))], allowedMentions: { parse: [] } }).catch(() => {})
  }
}
module.exports = { runQueueEdit }
