'use strict'

const { z } = require('zod')

const CAPABILITY_STATUSES = Object.freeze(['available', 'unavailable', 'disabled', 'degraded', 'pending'])
const LIFECYCLE_STATES = Object.freeze(['created', 'initializing', 'ready', 'degraded', 'stopping', 'stopped', 'failed'])

const CapabilitySchema = z.enum(['available', 'unavailable', 'disabled', 'degraded', 'pending'])

const OptionSchema = z.object({
  name: z.string().min(1).max(32),
  description: z.string().min(1).max(100),
  type: z.enum(['string', 'integer', 'number', 'boolean', 'user', 'member', 'channel', 'role', 'mentionable', 'attachment']),
  required: z.boolean().optional().default(false),
  autocomplete: z.boolean().optional().default(false),
  choices: z.array(z.object({ name: z.string().min(1).max(100), value: z.union([z.string(), z.number()]) })).optional(),
  minValue: z.number().optional(),
  maxValue: z.number().optional(),
  minLength: z.number().int().min(0).max(6000).optional(),
  maxLength: z.number().int().min(1).max(6000).optional(),
  channelTypes: z.array(z.number().int()).optional(),
})

const PreconditionRefSchema = z.union([
  z.string().min(1),
  z.object({ name: z.string().min(1), options: z.record(z.string(), z.unknown()).optional() }),
  z.custom(val => typeof val === 'function'),
])

const CommandSchema = z.object({
  name: z.string().min(1).max(32).regex(/^[a-z0-9_-]+$/i),
  category: z.string().min(1).default('Info'),
  description: z.string().min(1).max(500),
  usage: z.string().max(800).optional(),
  aliases: z.array(z.string().min(1)).optional().default([]),
  transports: z.array(z.enum(['slash', 'prefix', 'userContext', 'messageContext'])).min(1),
  group: z.string().min(1).max(32).optional(),
  subgroup: z.string().min(1).max(32).optional(),
  preconditions: z.array(PreconditionRefSchema).optional().default([]),
  memberpermissions: z.array(z.string()).optional().default([]),
  botpermissions: z.array(z.string()).optional().default([]),
  defaultMemberPermissions: z.array(z.union([z.string(), z.bigint()])).optional(),
  dmPermission: z.boolean().optional().default(false),
  cooldownSeconds: z.number().min(0).optional().default(1),
  defer: z.union([z.boolean(), z.object({ ephemeral: z.boolean().optional() })]).optional(),
  ephemeral: z.boolean().optional().default(false),
  enabled: z.boolean().optional().default(true),
  parameters: z.record(z.string(), z.unknown()).optional().default({}),
  options: z.array(OptionSchema).optional().default([]),
  execute: z.custom(val => typeof val === 'function', { message: 'Command requires execute(ctx)' }),
  autocomplete: z.custom(val => val === undefined || typeof val === 'function').optional(),
})

const InteractionSchema = z.object({
  id: z.string().min(1).max(100),
  kind: z.enum(['button', 'select', 'modal', 'contextMenu', 'autocomplete']),
  match: z.enum(['exact', 'prefix']).optional().default('exact'),
  aliases: z.array(z.string().min(1)).optional().default([]),
  preconditions: z.array(PreconditionRefSchema).optional().default([]),
  defer: z.union([z.boolean(), z.object({ mode: z.enum(['update', 'reply']).optional(), ephemeral: z.boolean().optional() })]).optional(),
  execute: z.custom(val => typeof val === 'function', { message: 'Interaction requires execute(ctx)' }),
})

const ListenerSchema = z.object({
  id: z.string().min(1),
  event: z.string().min(1),
  once: z.boolean().optional().default(false),
  guildGated: z.boolean().optional().default(false),
  mapReadyToDbReady: z.boolean().optional().default(false),
  source: z.enum(['discord', 'nyxlink', 'domain', 'lifecycle', 'job']).optional().default('discord'),
  execute: z.custom(val => typeof val === 'function', { message: 'Listener requires execute(ctx, ...args)' }),
})

const ModuleSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  dependencies: z.array(z.string().min(1)).optional().default([]),
  defaults: z.record(z.string(), z.unknown()).optional().default({}),
  permissions: z.record(z.string(), z.string()).optional().default({}),
  commands: z.array(z.unknown()).optional().default([]),
  interactions: z.array(z.unknown()).optional().default([]),
  listeners: z.array(z.unknown()).optional().default([]),
  tasks: z.array(z.unknown()).optional().default([]),
  events: z.object({
    consumed: z.array(z.string()).optional().default([]),
    emitted: z.array(z.string()).optional().default([]),
  }).optional().default({ consumed: [], emitted: [] }),
  api: z.array(z.string()).optional().default([]),
  realtime: z.object({
    emitted: z.array(z.string()).optional().default([]),
    consumed: z.array(z.string()).optional().default([]),
  }).optional().default({ emitted: [], consumed: [] }),
  capabilities: z.record(z.string(), z.union([CapabilitySchema, z.custom(val => typeof val === 'function')])).optional().default({}),
  initialize: z.custom(val => val === undefined || typeof val === 'function').optional(),
  shutdown: z.custom(val => val === undefined || typeof val === 'function').optional(),
})

/**
 * Defines and validates a canonical module manifest without requiring class inheritance.
 * @param {Record<string, unknown>} definition
 */
function defineModule(definition) {
  const parsed = ModuleSchema.parse(definition)
  return Object.freeze({ ...parsed, kind: 'module' })
}

/**
 * Defines and validates a declarative hybrid/single-transport command.
 * @param {Record<string, unknown>} definition
 */
function defineCommand(definition) {
  const parsed = CommandSchema.parse(definition)
  return Object.freeze({
    ...parsed,
    name: parsed.name.toLowerCase(),
    aliases: [...new Set(parsed.aliases.map(alias => alias.toLowerCase()))],
    kind: 'command',
  })
}

/**
 * Defines and validates a Discord/domain/NyxLink event listener.
 * @param {Record<string, unknown>} definition
 */
function defineListener(definition) {
  const parsed = ListenerSchema.parse(definition)
  return Object.freeze({ ...parsed, kind: 'listener' })
}

/**
 * Defines and validates a component/modal/autocomplete interaction handler.
 * @param {Record<string, unknown>} definition
 */
function defineInteraction(definition) {
  const parsed = InteractionSchema.parse(definition)
  return Object.freeze({ ...parsed })
}

module.exports = {
  CAPABILITY_STATUSES,
  LIFECYCLE_STATES,
  CapabilitySchema,
  ModuleSchema,
  CommandSchema,
  ListenerSchema,
  InteractionSchema,
  defineModule,
  defineCommand,
  defineListener,
  defineInteraction,
}
