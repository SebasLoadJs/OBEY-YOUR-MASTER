'use strict'

const { randomUUID } = require('node:crypto')
const { normalizeLocale } = require('../../services/i18n')
const { isExpiredInteractionError } = require('./errors')

/**
 * Normalizes Slash option lookups and resolved Prefix option values behind one uniform contract.
 * @param {any} source
 * @param {Record<string, unknown>} [resolvedValues]
 */
function createOptionsAccessor(source, resolvedValues = {}) {
  const native = source?.options || null
  const pick = (name, getter) => {
    if (Object.hasOwn(resolvedValues, name)) return resolvedValues[name]
    if (native && typeof native[getter] === 'function') return native[getter](name)
    return null
  }
  return Object.freeze({
    getString: name => {
      const val = pick(name, 'getString')
      return typeof val === 'string' ? val : null
    },
    getInteger: name => {
      const val = pick(name, 'getInteger')
      return Number.isInteger(val) ? Number(val) : null
    },
    getNumber: name => {
      const val = pick(name, 'getNumber')
      return typeof val === 'number' && Number.isFinite(val) ? val : null
    },
    getBoolean: name => {
      const val = pick(name, 'getBoolean')
      return typeof val === 'boolean' ? val : null
    },
    getUser: name => pick(name, 'getUser'),
    getMember: name => pick(name, 'getMember'),
    getChannel: name => pick(name, 'getChannel'),
    getRole: name => pick(name, 'getRole'),
    getAttachment: name => pick(name, 'getAttachment'),
    raw: resolvedValues,
  })
}

/**
 * Creates an isolated per-invocation ExecutionContext decoupled from global mutable state.
 */
function createExecutionContext(input) {
  const requestId = input.requestId || randomUUID()
  const transport = input.transport || 'slash'
  const interaction = input.interaction || null
  const message = input.message || null
  const guild = input.guild || interaction?.guild || message?.guild || null
  const channel = input.channel || interaction?.channel || message?.channel || null
  const user = input.user || interaction?.user || message?.author || null
  const member = input.member || interaction?.member || message?.member || null
  const guildId = input.guildId ?? guild?.id ?? null
  const channelId = input.channelId ?? channel?.id ?? null
  const userId = input.userId ?? user?.id ?? null
  const locale = normalizeLocale(input.locale || interaction?.locale || guild?.preferredLocale || 'es')
  const services = input.services || Object.freeze({})
  const rawLogger = input.logger || null
  const logger = typeof rawLogger?.child === 'function'
    ? rawLogger.child({ requestId, transport, guildId, userId })
    : rawLogger

  const options = createOptionsAccessor(interaction, input.resolvedOptions || {})
  let replyMessage = null

  async function defer(opts = {}) {
    if (!interaction || interaction.deferred || interaction.replied) return undefined
    try {
      if (opts.update && typeof interaction.deferUpdate === 'function') {
        return await interaction.deferUpdate()
      }
      if (typeof interaction.deferReply === 'function') {
        return await interaction.deferReply({ ephemeral: Boolean(opts.ephemeral) })
      }
    } catch (error) {
      if (isExpiredInteractionError(error)) return undefined
      throw error
    }
    return undefined
  }

  async function reply(payload) {
    if (interaction) {
      try {
        if (interaction.deferred) return await interaction.editReply(payload)
        if (interaction.replied) return await interaction.followUp(payload)
        return await interaction.reply(payload)
      } catch (error) {
        if (isExpiredInteractionError(error)) return null
        throw error
      }
    }
    if (message && typeof message.reply === 'function') {
      replyMessage = await message.reply(payload)
      return replyMessage
    }
    if (channel && typeof channel.send === 'function') {
      replyMessage = await channel.send(payload)
      return replyMessage
    }
    return null
  }

  async function edit(payload) {
    if (interaction) {
      try {
        return await interaction.editReply(payload)
      } catch (error) {
        if (isExpiredInteractionError(error)) return null
        throw error
      }
    }
    if (replyMessage && typeof replyMessage.edit === 'function') {
      return await replyMessage.edit(payload)
    }
    return null
  }

  async function followUp(payload) {
    if (interaction) {
      try {
        return await interaction.followUp(payload)
      } catch (error) {
        if (isExpiredInteractionError(error)) return null
        throw error
      }
    }
    return reply(payload)
  }

  return Object.freeze({
    requestId,
    transport,
    guildId,
    channelId,
    userId,
    locale,
    guild,
    channel,
    user,
    member,
    interaction,
    message,
    client: input.client || null,
    options,
    services,
    logger,
    defer,
    reply,
    edit,
    followUp,
  })
}

module.exports = {
  createExecutionContext,
  createOptionsAccessor,
}
