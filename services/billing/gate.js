'use strict'
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { PLANS, getTierConfig, listTiers, isValidTier } = require('./plans')

const BILLING_CONFIG_PATH = path.resolve(__dirname, '../../config/billing.json')
const DEFAULT_BILLING_CONFIG = Object.freeze({
  enabled: false,
  gateway: null,
  showOnWeb: false,
  defaultTier: 'free',
})

function loadBillingConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(BILLING_CONFIG_PATH, 'utf8'))
    return { ...DEFAULT_BILLING_CONFIG, ...(raw && typeof raw === 'object' ? raw : {}) }
  } catch {
    return { ...DEFAULT_BILLING_CONFIG }
  }
}

function resolveBillingConfig(client) {
  const base = loadBillingConfig()
  const override = client?._billingConfigOverride
  return override && typeof override === 'object' ? { ...base, ...override } : base
}

/**
 * Indica si el control de planes y pagos está activo globalmente.
 * Mientras sea `false`, todas las funciones del bot permanecen abiertas.
 */
function isBillingEnabled(client) {
  return Boolean(resolveBillingConfig(client).enabled)
}

/**
 * Obtiene el estado de plan resuelto de un servidor (incluyendo caducidad).
 */
function getGuildPlan(client, guildId) {
  const cfg = resolveBillingConfig(client)
  const defaultTier = isValidTier(cfg.defaultTier) ? cfg.defaultTier.toLowerCase() : 'free'
  const id = guildId ? String(guildId) : null
  const record = id && client?.plans?.get ? client.plans.get(id) : null
  const rawTier = record?.tier && isValidTier(record.tier) ? record.tier.toLowerCase() : defaultTier
  const expiryMs = record?.expiresAt ? new Date(record.expiresAt).getTime() : NaN
  const expired = Boolean(record?.expiresAt) && Number.isFinite(expiryMs) && expiryMs <= Date.now()
  const tier = expired ? defaultTier : rawTier

  return {
    guildId: id,
    tier,
    rawTier,
    expired,
    expiresAt: record?.expiresAt ?? null,
    licenseKey: record?.licenseKey ?? null,
    activatedBy: record?.activatedBy ?? null,
    activatedAt: record?.activatedAt ?? null,
    notes: record?.notes ?? '',
    config: getTierConfig(tier),
    billingEnabled: Boolean(cfg.enabled),
  }
}

/**
 * Verifica si un servidor puede usar una capacidad concreta.
 * En modo reposo (`enabled: false`) siempre devuelve `true`.
 */
function hasFeature(client, guildId, featureKey) {
  if (!isBillingEnabled(client)) return true
  const plan = getGuildPlan(client, guildId)
  return Boolean(plan.config.features[featureKey])
}

/**
 * Devuelve el límite numérico de una capacidad para el servidor.
 * En modo reposo (`enabled: false`) siempre devuelve `Infinity`.
 */
function getFeatureLimit(client, guildId, limitKey) {
  if (!isBillingEnabled(client)) return Infinity
  const plan = getGuildPlan(client, guildId)
  return plan.config.limits[limitKey] ?? 0
}

function generateLicenseKey(tier = 'pro') {
  const hex = crypto.randomBytes(4).toString('hex').toUpperCase()
  const label = isValidTier(tier) ? String(tier).trim().toUpperCase() : 'PRO'
  return `OBEY-${label}-${hex.slice(0, 4)}-${hex.slice(4, 8)}`
}

/**
 * Asigna o revoca el plan de un servidor en `client.plans`.
 */
function setGuildPlan(client, guildId, { tier = 'free', days = null, activatedBy = null, licenseKey = null, notes = '' } = {}) {
  if (!guildId) throw new Error('Se requiere un guildId válido')
  const normalizedTier = String(tier || '').trim().toLowerCase()
  if (!isValidTier(normalizedTier)) throw new Error(`Plan inválido: ${tier}`)

  const id = String(guildId)
  const durationDays = Number(days)
  const expiresAt = Number.isFinite(durationDays) && durationDays > 0
    ? new Date(Date.now() + durationDays * 86400000).toISOString()
    : null

  const payload = {
    guildId: id,
    tier: normalizedTier,
    licenseKey: normalizedTier === 'free' ? null : (licenseKey || generateLicenseKey(normalizedTier)),
    activatedBy: activatedBy ? String(activatedBy) : null,
    activatedAt: new Date().toISOString(),
    expiresAt: normalizedTier === 'free' ? null : expiresAt,
    notes: String(notes || ''),
  }

  if (client?.plans?.set) {
    client.plans.set(id, payload)
  }

  return getGuildPlan(client, id)
}

module.exports = {
  BILLING_CONFIG_PATH,
  loadBillingConfig,
  isBillingEnabled,
  getGuildPlan,
  hasFeature,
  getFeatureLimit,
  generateLicenseKey,
  setGuildPlan,
  PLANS,
  getTierConfig,
  listTiers,
  isValidTier,
}
