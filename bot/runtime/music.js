const { changeDjRole } = require('../../services/config/dj')
const { changeMusicDefault, equalizerProfiles } = require('../../services/config/music')
const { localeFor, t } = require('../../services/i18n')
const { setupFailureNotice } = require('../setup/errors')

async function runDjRoleCommand(client, message, args, action) {
  const locale = localeFor(client, message.guild?.id)
  const notice = (key, count = 0) => ({ content: t(locale, 'djRoles.' + key, { count }), allowedMentions: { parse: [], repliedUser: false } })
  let reply
  try {
    const match = String(args?.[0] || '').match(/^(?:<@&(\d{17,20})>|(\d{17,20}))$/)
    const result = await changeDjRole(client, {
      guildId: message.guild?.id, actorId: message.author?.id,
      channelId: message.channel?.id, transport: 'prefix',
    }, match?.[1] || match?.[2], action)
    reply = notice(result.status, result.roles.length)
    if (result.roles.length) reply.content += '\n' + result.roles.slice(0, 20).map(id => `<@&${id}>`).join(', ')
    else reply.content += '\n' + t(locale, 'djRoles.empty')
  } catch (error) {
    const code = error.code || error.message
    reply = setupFailureNotice(locale, error, notice(code === 'invalid_dj_role' ? 'invalid' : code === 'setup_conflict' ? 'conflict' : 'unavailable'), 'dj-roles/command')
  }
  try { return await message.reply(reply) } catch { try { return await message.author.send(reply) } catch { return undefined } }
}

async function runMusicDefaultCommand(client, message, args, field) {
  const locale = localeFor(client, message.guild?.id)
  const notice = (key, variables) => ({ content: t(locale, 'musicDefaults.' + key, variables), allowedMentions: { parse: [], repliedUser: false } })
  let reply
  try {
    let value
    if (field === 'volume' && args?.length === 1 && /^\d{1,3}$/.test(args[0])) value = Number(args[0])
    if (field === 'equalizer' && args?.length === 1) value = args[0].toLowerCase()
    if ((field === 'volume' && (value === undefined || value < 1 || value > 150)) || (field === 'autoplay' && args?.length) ||
        (field === 'equalizer' && (args?.length > 1 || (value !== undefined && !Object.hasOwn(equalizerProfiles, value))))) {
      throw Object.assign(new Error('invalid_setup'), { code: 'invalid_setup' })
    }
    const saved = await changeMusicDefault(client, {
      guildId: message.guild?.id, channelId: message.channel?.id,
      actorId: message.author?.id, transport: 'prefix',
    }, field, value)
    if (field === 'volume') reply = notice('volumeSaved', { volume: saved.values.volume })
    else if (field === 'equalizer') reply = notice('equalizerSaved', { preset: saved.values.equalizer })
    else reply = notice(saved.values.autoplay ? 'autoplayOn' : 'autoplayOff')
  } catch (error) {
    const key = error.code === 'invalid_setup' ? field + 'Invalid' : error.code === 'setup_conflict' ? 'conflict' : 'unavailable'
    reply = setupFailureNotice(locale, error, notice(key), 'music-defaults/command')
  }
  try { return await message.reply(reply) }
  catch { try { return await message.author.send(reply) } catch { return undefined } }
}

module.exports = { runDjRoleCommand, runMusicDefaultCommand }
