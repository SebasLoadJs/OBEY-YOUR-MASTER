const { t, localeFor } = require('../../../services/i18n')
const { changeThreadMembership, joinActiveThreads, deleteThread, changeThreadSettings } = require('../application/threads')

function threadActionReply(locale, result) {
  const key = result?.status || 'unavailable'
  return {
    content: t(locale, 'moderationThreadActions.' + key, {
      thread: result?.threadId ? `<#${result.threadId}>` : '',
      joined: result?.joined ?? 0, failed: result?.failed ?? 0,
      remaining: result?.remaining ?? 0,
    }),
    allowedMentions: { parse: [], repliedUser: false },
  }
}

async function runPrefixThreadAction(client, message, args, command) {
  const locale = localeFor(client, message.guild?.id)
  let result
  try {
    result = command === 'jointhreads' ? await joinActiveThreads(client, message)
      : command === 'deletethread' ? await deleteThread(client, message, args)
        : await changeThreadMembership(client, message, args, command)
  } catch { result = { status: 'unavailable' } }
  const reply = threadActionReply(locale, result)
  try { return await message.reply(reply) }
  catch { try { return await message.author.send(reply) } catch { return undefined } }
}

function threadSettingsReply(locale, result) {
  const key = result?.status === 'changed' ? result.command : result?.status || 'unavailable'
  return {
    content: t(locale, 'moderationThreadSettings.' + key,
      { thread: result?.threadId ? `<#${result.threadId}>` : '', minutes: result?.value ?? 0 }),
    allowedMentions: { parse: [], repliedUser: false },
  }
}

async function runPrefixThreadSettings(client, message, args, command) {
  const locale = localeFor(client, message.guild?.id)
  let result
  try { result = await changeThreadSettings(client, message, args, command) }
  catch { result = { status: 'unavailable' } }
  const reply = threadSettingsReply(locale, result)
  try { return await message.reply(reply) }
  catch { try { return await message.author.send(reply) } catch { return undefined } }
}

module.exports = { runPrefixThreadAction, threadActionReply, runPrefixThreadSettings, threadSettingsReply }
