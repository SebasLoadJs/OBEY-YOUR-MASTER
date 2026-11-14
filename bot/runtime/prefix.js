const { EmbedBuilder, escapeMarkdown } = require('discord.js')
const { createPrefixSettings, prefixSchema } = require('../../services/config/prefix')
const { createGlobalPrefixSettings } = require('../../services/config/prefix')
const { requireSetupAccess } = require('../setup/access')
const { setupFailureNotice } = require('../setup/errors')
const { localeFor, t } = require('../../services/i18n')

async function changeGuildPrefix(client, origin, prefix, slash = false) {
  const context = {
    guildId: origin.guild.id,
    actorId: (origin.user || origin.author).id,
    channelId: origin.channelId || origin.channel?.id,
  }
  const locale = localeFor(client, context.guildId)
  const reply = payload => slash ? origin.editReply(payload) : origin.reply(payload)
  if (slash) await origin.deferReply({ ephemeral: true })
  const notice = key => ({ content: t(locale, `setup.prefix.${key}`), embeds: [], components: [], allowedMentions: { parse: [], repliedUser: false } })
  try {
    if (!prefixSchema.safeParse(prefix).success) return reply(notice('invalid'))
    await requireSetupAccess(client, context)
    const service = createPrefixSettings(client), before = await service.read(context.guildId)
    await requireSetupAccess(client, context)
    await service.save(context.guildId, { prefix }, before.revision)
    return reply({
      embeds: [new EmbedBuilder().setColor(0x22C55E).setTitle(t(locale, 'setup.prefix.saved'))
        .setDescription(t(locale, 'setup.prefix.current', { prefix: escapeMarkdown(prefix) }))],
      allowedMentions: { parse: [], repliedUser: false },
    })
  } catch (error) {
    const key = error.code === 'setup_conflict' ? 'conflict' : error.code === 'invalid_setup' ? 'invalid' : 'unavailable'
    return reply(setupFailureNotice(locale, error, notice(key), 'prefix/command'))
  }
}

async function changeGlobalPrefix(client, message, args = [], options) {
  const context = { guildId: message.guild?.id, channelId: message.channelId || message.channel?.id, actorId: message.author.id }
  const locale = localeFor(client, context.guildId)
  const notice = (key, variables) => ({
    content: t(locale, 'globalPrefix.' + key, variables),
    embeds: [], components: [], allowedMentions: { parse: [], repliedUser: false },
  })
  let response
  try {
    const service = createGlobalPrefixSettings(client, context, options), before = await service.read()
    if (!args.length) response = notice('current', { prefix: escapeMarkdown(String(before.values.prefix)) })
    else if (args.length !== 1 || !prefixSchema.safeParse(args[0]).success) response = notice('invalid')
    else {
      const saved = await service.save(null, { prefix: args[0] }, before.revision)
      response = notice('saved', { prefix: escapeMarkdown(saved.values.prefix) })
    }
  } catch (error) {
    const key = error.code === 'setup_denied' ? 'ownerOnly' : error.code === 'setup_conflict' ? 'conflict' : 'unavailable'
    response = setupFailureNotice(locale, error, notice(key), 'global-prefix/command')
  }
  return message.reply(response)
}

module.exports = { changeGuildPrefix, changeGlobalPrefix }
