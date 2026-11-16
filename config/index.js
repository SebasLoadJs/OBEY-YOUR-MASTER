const fs = require('node:fs')
const path = require('node:path')
const { z } = require('zod')

const CONFIG_DIR = __dirname

const nodeSchema = z.object({
  identifier: z.string().min(1),
  id: z.string().optional(),
  label: z.string().optional(),
  visibility: z.enum(['private', 'public']).optional(),
  host: z.string().min(1),
  port: z.number().int().positive(),
  password: z.string().default(''),
  secure: z.boolean().default(false),
  priority: z.number().int().nonnegative().default(1),
  enabled: z.boolean().default(true),
})

const nodesFileSchema = z.object({
  defaultNodeId: z.string().default('auto'),
  nodes: z.array(nodeSchema).default([]),
})

const botConfigSchema = z.object({
  prefix: z.string().min(1).default('!'),
  ownerIDS: z.array(z.string()).default([]),
  ownerid: z.string().default(''),
  status: z
    .object({
      text: z.string().default('OBEY YOUR MASTER | !help'),
      text2: z.string().default(''),
      type: z.string().default('LISTENING'),
      url: z.string().default(''),
    })
    .default({}),
  settings: z.record(z.string(), z.unknown()).default({}),
  lyricssettings: z
    .object({
      lyrics_finder: z.boolean().default(true),
    })
    .default({ lyrics_finder: true }),
})

const billingSchema = z.object({
  enabled: z.boolean().default(false),
  gateway: z.string().nullable().default(null),
  showOnWeb: z.boolean().default(false),
  defaultTier: z.string().default('free'),
})

const topggSchema = z.object({
  enabled: z.boolean().default(false),
  showOnWeb: z.boolean().default(false),
  showInBot: z.boolean().default(false),
  voteUrl: z.string().default(''),
  postStats: z.boolean().default(false),
  webhook: z
    .object({
      enabled: z.boolean().default(false),
      path: z.string().default('/api/webhooks/topgg'),
    })
    .default({ enabled: false, path: '/api/webhooks/topgg' }),
  rewards: z
    .object({
      enabled: z.boolean().default(false),
      coins: z.number().int().nonnegative().default(250),
      roleId: z.string().nullable().default(null),
    })
    .default({ enabled: false, coins: 250, roleId: null }),
})

function readJson(filePath, fallback = {}) {
  try {
    if (!fs.existsSync(filePath)) return fallback
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    throw new Error(`Invalid JSON in ${path.basename(filePath)}: ${error.message}`)
  }
}

function applyNodeEnvOverrides(nodes, env) {
  const host = env.LAVALINK_HOST
  const port = env.LAVALINK_PORT ? Number(env.LAVALINK_PORT) : null
  const password = env.LAVALINK_PASSWORD
  return nodes.map(node => {
    const isLocal = ['127.0.0.1', 'localhost', '::1'].includes(node.host.toLowerCase())
    const resolvedPassword =
      node.password || (isLocal && password ? password : '')
    if (isLocal && (host || port || password)) {
      return {
        ...node,
        host: host || node.host,
        port: Number.isFinite(port) && port > 0 ? port : node.port,
        password: resolvedPassword,
        visibility: node.visibility || 'private',
      }
    }
    return { ...node, password: resolvedPassword }
  })
}

/**
 * Loads, validates, and merges all JSON configuration files with environment overrides.
 * @param {NodeJS.ProcessEnv} [env]
 */
function loadConfig(env = process.env) {
  const rawConfig = readJson(path.join(CONFIG_DIR, 'config.json'), {})
  const rawNodes = readJson(path.join(CONFIG_DIR, 'nodes.json'), { nodes: [] })
  const rawBilling = readJson(path.join(CONFIG_DIR, 'billing.json'), {})
  const rawTopgg = readJson(path.join(CONFIG_DIR, 'topgg.json'), {})

  const botConfig = botConfigSchema.parse(rawConfig)
  const nodesFile = nodesFileSchema.parse(rawNodes)
  const billing = billingSchema.parse(rawBilling)
  const topgg = topggSchema.parse(rawTopgg)

  const resolvedNodes = applyNodeEnvOverrides(nodesFile.nodes, env)

  const config = {
    ...botConfig,
    token: env.DISCORD_TOKEN || env.TOKEN || '',
    mongourl: env.MONGO_URL || env.MONGODB_URI || '',
    spotify: {
      clientID: env.SPOTIFY_CLIENT_ID || '',
      clientSecret: env.SPOTIFY_CLIENT_SECRET || '',
    },
    clientsettings: {
      defaultNodeId: env.LAVALINK_DEFAULT_NODE || nodesFile.defaultNodeId,
      nodes: resolvedNodes,
    },
  }

  return {
    config,
    nodes: resolvedNodes,
    defaultNodeId: config.clientsettings.defaultNodeId,
    billing,
    topgg,
  }
}

/**
 * Public feature-flag summary safe to expose to the web dashboard and bot help.
 */
function getPublicFeatures(loaded = loadConfig()) {
  return {
    billing: {
      enabled: loaded.billing.enabled,
      showOnWeb: loaded.billing.showOnWeb,
      defaultTier: loaded.billing.defaultTier,
    },
    topgg: {
      enabled: loaded.topgg.enabled,
      showOnWeb: loaded.topgg.showOnWeb,
      showInBot: loaded.topgg.showInBot,
      voteUrl: loaded.topgg.showOnWeb || loaded.topgg.showInBot ? loaded.topgg.voteUrl : '',
    },
  }
}

const loaded = loadConfig()

module.exports = {
  ...loaded,
  loadConfig,
  getPublicFeatures,
}
