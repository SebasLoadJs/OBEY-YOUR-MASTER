'use strict'

const PLANS = Object.freeze({
  free: Object.freeze({
    id: 'free',
    name: 'Free',
    badgeKey: 'icon.star',
    color: '#94a3b8',
    limits: Object.freeze({
      maxQueue: 100,
      maxTickets: 1,
      maxCustomLists: 3,
    }),
    features: Object.freeze({
      audioFilters: false,
      autoplay247: false,
      customCanvas: false,
      antiNuke: false,
      aiChat: false,
      priorityNodes: false,
    }),
  }),
  pro: Object.freeze({
    id: 'pro',
    name: 'Pro',
    badgeKey: 'icon.boost',
    color: '#a855f7',
    limits: Object.freeze({
      maxQueue: 500,
      maxTickets: 3,
      maxCustomLists: 15,
    }),
    features: Object.freeze({
      audioFilters: true,
      autoplay247: true,
      customCanvas: true,
      antiNuke: false,
      aiChat: false,
      priorityNodes: true,
    }),
  }),
  vip: Object.freeze({
    id: 'vip',
    name: 'VIP',
    badgeKey: 'icon.crown',
    color: '#f59e0b',
    limits: Object.freeze({
      maxQueue: Infinity,
      maxTickets: Infinity,
      maxCustomLists: Infinity,
    }),
    features: Object.freeze({
      audioFilters: true,
      autoplay247: true,
      customCanvas: true,
      antiNuke: true,
      aiChat: true,
      priorityNodes: true,
    }),
  }),
})

function normalizeTier(tier) {
  return typeof tier === 'string' ? tier.trim().toLowerCase() : ''
}

function isValidTier(tier) {
  return Object.hasOwn(PLANS, normalizeTier(tier))
}

function getTierConfig(tier = 'free') {
  const key = normalizeTier(tier)
  return isValidTier(key) ? PLANS[key] : PLANS.free
}

function listTiers() {
  return [PLANS.free, PLANS.pro, PLANS.vip]
}

module.exports = { PLANS, getTierConfig, listTiers, isValidTier }
