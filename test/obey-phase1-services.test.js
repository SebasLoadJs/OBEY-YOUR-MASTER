'use strict'
require('colors')
const assert = require('node:assert/strict')
const test = require('node:test')
const { Collection } = require('discord.js')

const { initServices } = require('../services/loader')
const { createLogger, initLogger } = require('../services/logger')
const billing = require('../services/billing/billing')
const emojisConfig = require('../config/emojis.json')
const PlanSchema = require('../database/schemas/PlanSchema')
const loaddb = require('../database/load')
const planCommand = require('../slashCommands/plan')
const licenseCommand = require('../slashCommands/Owner/license')
const { snapshotCatalog } = require('../bot/publication/catalog')

function createMockInteraction({ userId = '999999999999999999', guildId = '111111111111111111', strings = {}, integers = {} } = {}) {
  const replies = []
  return {
    replies,
    interaction: {
      guildId,
      guild: { id: guildId, name: 'OBEY Test Guild' },
      user: { id: userId },
      member: { id: userId },
      options: {
        getString: name => (Object.hasOwn(strings, name) ? strings[name] : null),
        getInteger: name => (Object.hasOwn(integers, name) ? integers[name] : null),
      },
      reply: async payload => {
        replies.push(payload)
        return payload
      },
    },
  }
}

test('config/billing.json permanece en modo reposo por defecto', () => {
  const cfg = billing.loadBillingConfig()
  assert.equal(cfg.enabled, false)
  assert.equal(cfg.gateway, null)
  assert.equal(cfg.showOnWeb, false)
  assert.equal(cfg.defaultTier, 'free')
})

test('services/logger renderiza banner ASCII y registra niveles con tag', () => {
  const calls = []
  const fakeConsola = {
    box: text => calls.push(['box', text]),
    withTag: tag => ({
      info: msg => calls.push(['info', tag, msg]),
      success: msg => calls.push(['success', tag, msg]),
      warn: msg => calls.push(['warn', tag, msg]),
      error: msg => calls.push(['error', tag, msg]),
      ready: msg => calls.push(['ready', tag, msg]),
    }),
  }

  const origWrite = process.stdout.write
  let stdoutOut = ''
  process.stdout.write = chunk => {
    stdoutOut += String(chunk)
    return true
  }
  try {
    const logger = createLogger(fakeConsola)
    const bannerResult = logger.printBanner('OBEY', 'SUBTITLE')
    assert.ok(bannerResult.banner.length > 0)
    assert.ok(stdoutOut.length > 0)
    logger.info('Boot', 'hola')
    logger.success('Boot', 'ok')
    logger.warn('Boot', 'cuidado')
    logger.error('Boot', 'fallo')
    logger.ready('Boot', 'listo')
  } finally {
    process.stdout.write = origWrite
  }

  assert.deepEqual(calls.map(c => c[0]), ['box', 'info', 'success', 'warn', 'error', 'ready'])

  const client = {}
  const attached = initLogger(client)
  assert.equal(client.logger, attached)
})

test('initServices inicializa logger y billing en client.services en modo reposo', () => {
  const client = { plans: new Map() }
  const services = initServices(client, { printBanner: false })
  assert.equal(client.services, services)
  assert.ok(client.logger)
  assert.ok(client.billing)
  assert.equal(client.billing.isBillingEnabled(), false)

  for (const feature of ['audioFilters', 'autoplay247', 'customCanvas', 'antiNuke', 'aiChat', 'priorityNodes']) {
    assert.equal(client.billing.hasFeature('guild-free', feature), true)
  }
  for (const limit of ['maxQueue', 'maxTickets', 'maxCustomLists']) {
    assert.equal(client.billing.getFeatureLimit('guild-free', limit), Infinity)
  }
})

test('services/billing aplica tiers free/pro/vip y caducidad cuando billing está activo', () => {
  const client = {
    plans: new Map(),
    _billingConfigOverride: { enabled: true },
  }
  initServices(client, { printBanner: false })

  assert.equal(client.billing.isBillingEnabled(), true)
  assert.equal(client.billing.getGuildPlan('g1').tier, 'free')
  assert.equal(client.billing.hasFeature('g1', 'audioFilters'), false)
  assert.equal(client.billing.getFeatureLimit('g1', 'maxQueue'), 100)

  const pro = client.billing.setGuildPlan('g1', { tier: 'pro', days: 30, activatedBy: 'owner1' })
  assert.equal(pro.tier, 'pro')
  assert.match(pro.licenseKey, /^OBEY-PRO-[0-9A-F]{4}-[0-9A-F]{4}$/)
  assert.equal(client.billing.hasFeature('g1', 'audioFilters'), true)
  assert.equal(client.billing.hasFeature('g1', 'antiNuke'), false)
  assert.equal(client.billing.getFeatureLimit('g1', 'maxQueue'), 500)

  const vip = client.billing.setGuildPlan('g2', { tier: 'vip', activatedBy: 'owner1' })
  assert.equal(vip.tier, 'vip')
  assert.match(vip.licenseKey, /^OBEY-VIP-[0-9A-F]{4}-[0-9A-F]{4}$/)
  assert.equal(client.billing.hasFeature('g2', 'antiNuke'), true)
  assert.equal(client.billing.hasFeature('g2', 'aiChat'), true)
  assert.equal(client.billing.getFeatureLimit('g2', 'maxQueue'), Infinity)

  // Caducidad expirada regresa a free efectivo
  client.plans.set('g-expired', {
    guildId: 'g-expired',
    tier: 'vip',
    expiresAt: new Date(Date.now() - 60_000).toISOString(),
  })
  const expired = client.billing.getGuildPlan('g-expired')
  assert.equal(expired.rawTier, 'vip')
  assert.equal(expired.expired, true)
  assert.equal(expired.tier, 'free')
  assert.equal(client.billing.hasFeature('g-expired', 'antiNuke'), false)

  assert.throws(() => client.billing.setGuildPlan('g1', { tier: 'diamond' }), /Plan inválido/)
})

test('PlanSchema y loaddb registran el store client.plans', async () => {
  for (const field of ['guildId', 'tier', 'licenseKey', 'activatedBy', 'activatedAt', 'expiresAt', 'notes']) {
    assert.ok(PlanSchema.schema.path(field), `PlanSchema debe incluir ${field}`)
  }

  const fakeClient = { once: () => {} }
  await loaddb(fakeClient)
  assert.ok(fakeClient.plans)
  assert.equal(typeof fakeClient.plans.get, 'function')
  assert.equal(typeof fakeClient.plans.set, 'function')
})

test('/plan muestra el plan del servidor y modo abierto cuando billing está en reposo', async () => {
  const client = { plans: new Map() }
  initServices(client, { printBanner: false })
  const ctx = createMockInteraction({ guildId: '777777777777777777' })

  await planCommand.run(client, ctx.interaction)
  assert.equal(ctx.replies.length, 1)
  assert.equal(ctx.replies[0].ephemeral, true)
  const embedJson = ctx.replies[0].embeds[0].toJSON()
  assert.match(embedJson.title, /OBEY Test Guild/)
  assert.match(embedJson.description, /Modo Abierto activo/)
  assert.equal(embedJson.fields.length, 2)
})

test('/owner license bloquea no-owners y permite grant/status/revoke al owner', async () => {
  const ownerId = '1087034447825735741'
  const client = {
    plans: new Map(),
    config: { ownerIDS: [ownerId], ownerid: ownerId },
  }
  initServices(client, { printBanner: false })

  const denied = createMockInteraction({
    userId: '123456789012345678',
    strings: { action: 'grant', tier: 'vip' },
  })
  await licenseCommand.run(client, denied.interaction)
  assert.equal(denied.replies[0].ephemeral, true)
  assert.match(denied.replies[0].content, /Acceso denegado/)
  assert.equal(client.plans.size, 0)

  const granted = createMockInteraction({
    userId: ownerId,
    guildId: '555555555555555555',
    strings: { action: 'grant', tier: 'pro' },
    integers: { days: 15 },
  })
  await licenseCommand.run(client, granted.interaction)
  assert.equal(granted.replies[0].ephemeral, true)
  const grantEmbed = granted.replies[0].embeds[0].toJSON()
  assert.match(grantEmbed.title, /Plan Pro asignado/)
  assert.equal(client.billing.getGuildPlan('555555555555555555').tier, 'pro')

  const status = createMockInteraction({
    userId: ownerId,
    guildId: '555555555555555555',
    strings: { action: 'status' },
  })
  await licenseCommand.run(client, status.interaction)
  assert.match(status.replies[0].embeds[0].toJSON().title, /Estado de licencia/)

  const revoked = createMockInteraction({
    userId: ownerId,
    guildId: '555555555555555555',
    strings: { action: 'revoke' },
  })
  await licenseCommand.run(client, revoked.interaction)
  assert.match(revoked.replies[0].embeds[0].toJSON().title, /Licencia revocada a Free/)
  assert.equal(client.billing.getGuildPlan('555555555555555555').tier, 'free')
})

test('bot/slash y snapshotCatalog cargan /plan y /owner license sin exceder límites de Discord', () => {
  require('colors')
  const client = { slashCommands: new Collection() }
  require('../bot/slash')(client)
  assert.equal(client.slashCommands.has('normalplan'), true)
  assert.equal(client.slashCommands.has('ownerlicense'), true)

  const snap = snapshotCatalog(client)
  assert.ok(snap.roots >= 22)
  assert.ok(snap.invocations >= 146)
})

test('config/emojis.json contiene los 339 emojis V6 reales de Discord Cloud sin IDs heredados', () => {
  assert.equal(emojisConfig.applicationId, '1460818547193417931')
  assert.equal(Object.keys(emojisConfig.v6).length, 339)
  assert.equal(emojisConfig.numberEmojis.length, 11)
  assert.match(emojisConfig.msg.SUCCESS, /^<:obey_success_[0-9a-f]{8}:\d{17,20}>$/)
  assert.match(emojisConfig.msg.loading, /^<a:obey_motion_cargando_[0-9a-f]{8}:\d{17,20}>$/)
  assert.match(emojisConfig.react.SUCCESS, /^\d{17,20}$/)
  assert.doesNotMatch(JSON.stringify(emojisConfig), /833101350623117342|843943149915078696/)
})

