'use strict'

const user = require('./user')
const member = require('./member')
const channel = require('./channel')
const role = require('./role')
const duration = require('./duration')
const emoji = require('./emoji')
const message = require('./message')
const attachment = require('./attachment')
const { ValidationError } = require('../core/errors')

const RESOLVERS = new Map([
  [user.name, user.resolve],
  [member.name, member.resolve],
  [channel.name, channel.resolve],
  [role.name, role.resolve],
  [duration.name, duration.resolve],
  [emoji.name, emoji.resolve],
  [message.name, message.resolve],
  [attachment.name, attachment.resolve],
])

/**
 * Resolves a named option or token through one of the built-in resolvers.
 * @param {string} type
 * @param {any} ctx
 * @param {string} rawOrOptionName
 * @param {Record<string, unknown>} [opts]
 */
async function resolveArgument(type, ctx, rawOrOptionName, opts = {}) {
  const fn = RESOLVERS.get(type)
  if (!fn) {
    return {
      ok: false,
      error: new ValidationError('unknown_resolver', `Resolver no registrado: ${type}`),
    }
  }
  return fn(ctx, rawOrOptionName, opts)
}

module.exports = {
  RESOLVERS,
  resolveArgument,
  resolveUser: user.resolve,
  resolveMember: member.resolve,
  resolveChannel: channel.resolve,
  resolveRole: role.resolve,
  resolveDuration: duration.resolve,
  resolveEmoji: emoji.resolve,
  resolveMessage: message.resolve,
  resolveAttachment: attachment.resolve,
}
