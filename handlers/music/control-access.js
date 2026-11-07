const { PermissionFlagsBits: F } = require('discord.js')
const { commandDenial } = require('./permissions')
const accessDenied = () => Object.assign(Error('music_control_access'), { code: 'music_control_access' })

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

module.exports = { authorizeQueueControl }
