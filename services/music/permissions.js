const { PermissionFlagsBits } = require('discord.js')
const F = PermissionFlagsBits
const accessDenied = () => Object.assign(Error('music_control_access'), { code: 'music_control_access' })

function commandDenial(client, member, name, track, { checkDj = false } = {}) {
  if (!member) return 'No se pudo comprobar tu pertenencia al servidor.'
  if (member.permissions?.has(PermissionFlagsBits.Administrator)) return null
  const settings = client.settings.get(member.guild.id) || {}
  const roles = settings.djroles || []
  const dj = roles.some(role => member.roles?.cache?.has(role))
  const info = track?.info || track
  const requester = String(info?.requesterId || info?.requester?.id || '') === member.id
  if ((settings.djonlycmds || []).includes(name) && !dj) return 'Este comando requiere un rol de DJ.'
  if ((settings.requestonlycmds || []).includes(name) && !requester) return 'Este comando está reservado al solicitante de la canción.'
  if (checkDj && track && roles.length && !dj && !requester) return 'Necesitas un rol de DJ o ser el solicitante de la canción.'
  return null
}

async function authorizeQueueControl(client, context, voiceId, command) {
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
  const names = Array.isArray(command) ? command : [command]
  if (names.some(name => commandDenial(client, member, name, client.music.getState(guild.id).currentTrack, { checkDj: true }))) throw accessDenied()
}

module.exports = { commandDenial, authorizeQueueControl }
