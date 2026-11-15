'use strict'

const { APP_ROOT, fromRoot, resolveSafe } = require('./core/paths')
const errors = require('./core/errors')
const { createContainer } = require('./core/container')
const { createRegistry } = require('./core/registry')
const { createLifecycle } = require('./core/lifecycle')
const { createRuntime } = require('./core/runtime')
const { defineModule, defineCommand, defineListener, defineInteraction } = require('./core/contracts')
const { createExecutionContext, createOptionsAccessor } = require('./core/context')
const resolvers = require('./resolvers')
const { createCooldownStore, defaultCooldownStore } = require('./pipeline/cooldown')
const { executePipeline } = require('./pipeline/execute')

module.exports = {
  APP_ROOT,
  fromRoot,
  resolveSafe,
  ...errors,
  createContainer,
  createRegistry,
  createLifecycle,
  createRuntime,
  createExecutionContext,
  createOptionsAccessor,
  defineModule,
  defineCommand,
  defineListener,
  defineInteraction,
  ...resolvers,
  createCooldownStore,
  defaultCooldownStore,
  executePipeline,
}
