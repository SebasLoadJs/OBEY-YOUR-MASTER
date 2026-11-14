const { randomUUID, createHash } = require('node:crypto')
const { identifier, JobError } = require('../jobs/service')
const { snapshotGuild, structureRevision } = require('./snapshot')
const { validateBlueprint } = require('./blueprint')
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
function safeSnapshot(value, guildId) {
  if (!value || value.schemaVersion !== 1 || value.guildId !== guildId || typeof value.name !== 'string' || value.name.length > 100 ||
      typeof value.capturedAt !== 'string' || !Number.isFinite(Date.parse(value.capturedAt)) ||
      !Array.isArray(value.channels) || !Array.isArray(value.roles)) throw new JobError('Invalid restore snapshot')
  const pick = (resource, fields) => Object.fromEntries(fields.map(key => [key, resource[key]]))
  const channels = value.channels.map(resource => pick(resource, ['id', 'name', 'type', 'parentId', 'position', 'topic', 'nsfw', 'bitrate', 'userLimit', 'rateLimitPerUser', 'overwrites']))
  for (const channel of channels) if (Array.isArray(channel.overwrites)) channel.overwrites = channel.overwrites.map(overwrite => pick(overwrite, ['id', 'type', 'allow', 'deny']))
  const roles = value.roles.map(resource => pick(resource, ['id', 'name', 'position', 'permissions', 'color', 'hoist', 'mentionable', 'managed']))
  const roleColors = {}
  if (value.roleColors !== undefined) {
    if (!value.roleColors || typeof value.roleColors !== 'object' || Array.isArray(value.roleColors)) throw new JobError('Invalid role colors')
    for (const [id, colors] of Object.entries(value.roleColors).sort(([a], [b]) => a.localeCompare(b))) {
      if (!roles.some(role => role.id === id) || !colors || typeof colors !== 'object') throw new JobError('Invalid role colors')
      const parsed = pick(colors, ['primaryColor', 'secondaryColor', 'tertiaryColor'])
      if (!Number.isInteger(parsed.primaryColor) || Object.values(parsed).some(color => color !== null && (!Number.isInteger(color) || color < 0 || color > 0xffffff))) throw new JobError('Invalid role colors')
      Object.defineProperty(roleColors, id, { value: parsed, enumerable: true })
    }
  }
  const revision = structureRevision(channels, roles, roleColors)
  if (revision !== value.revision) throw new JobError('Invalid restore snapshot revision')
  validateBlueprint({ schemaVersion: 1, baseRevision: revision, channels, roles }, { guildId, revision, channels, roles })
  return { schemaVersion: 1, guildId, name: value.name, capturedAt: value.capturedAt, completeness: 'structure_only',
    scope: ['guild_channels', 'roles', 'permission_overwrites'],
    warnings: ['No incluye mensajes, miembros, hilos ni configuración de OBEY.',
      'No restaura IDs eliminados, enlaces, mensajes ni recursos externos.'], channels, roles,
    ...(Object.keys(roleColors).length ? { roleColors } : {}), revision }
}
function project(point, includeSnapshot = false) {
  if (!point) return null
  if (digest(point.snapshot) !== point.digest) throw new JobError('Restore point integrity failed', 'restore_point_corrupt')
  return { id: point._id, schemaVersion: point.schemaVersion, createdAt: point.createdAt, createdBy: point.actorId,
    origin: point.origin, completeness: point.snapshot.completeness, scope: point.snapshot.scope, warnings: point.snapshot.warnings,
    revision: point.snapshot.revision, capturedAt: point.snapshot.capturedAt,
    channelCount: point.snapshot.channels.length, roleCount: point.snapshot.roles.length,
    ...(includeSnapshot ? { snapshot: structuredClone(point.snapshot) } : {}) }
}
function createRestorePointService({ repository, snapshot = snapshotGuild, storageReady = () => true }) {
  const requireStorage = () => { if (!storageReady()) throw new JobError('Restore storage unavailable', 'storage_unavailable') }
  return {
    async create(guild, actorId, jobId, lease, origin = 'manual') {
      identifier(guild?.id, 'guild'); identifier(actorId, 'actor'); identifier(jobId, 'job ID'); requireStorage()
      if (!['manual', 'before_apply'].includes(origin)) throw new JobError('Invalid restore origin')
      const old = await repository.findByJob(guild.id, actorId, jobId)
      if (old) return project(old)
      const current = safeSnapshot(await snapshot(guild), guild.id)
      await lease?.assertOwned()
      const record = await repository.ensure({ _id: randomUUID(), schemaVersion: 1, guildId: guild.id, actorId, jobId,
        createdAt: new Date(), origin, snapshot: current, digest: digest(current) })
      return project(record)
    },
    async get(id, guildId, actorId) {
      identifier(id, 'restore point'); identifier(guildId, 'guild'); identifier(actorId, 'actor'); requireStorage()
      return project(await repository.get(id, guildId, actorId), true)
    },
    async list(guildId, actorId) {
      identifier(guildId, 'guild'); identifier(actorId, 'actor'); requireStorage()
      return (await repository.list(guildId, actorId)).map(point => project(point))
    },
  }
}
module.exports = { createRestorePointService, safeSnapshot, createRestorePointRepository }

function createRestorePointRepository(model = require('../../database/schemas/ArchitectRestorePointSchema')) {
  function scope(guildId, actorId) { identifier(guildId, 'guild'); identifier(actorId, 'actor') }
  return {
    async ensure(input) {
      scope(input.guildId, input.actorId); identifier(input._id, 'restore point'); identifier(input.jobId, 'job ID')
      await model.init()
      const record = Object.fromEntries(['_id', 'schemaVersion', 'guildId', 'actorId', 'jobId', 'createdAt', 'origin', 'snapshot', 'digest'].map(key => [key, input[key]]))
      try { return (await model.create(record)).toObject() }
      catch (error) {
        if (error.code !== 11000) throw error
        const old = await this.findByJob(input.guildId, input.actorId, input.jobId)
        if (!old) throw error
        return old
      }
    },
    async findByJob(guildId, actorId, jobId) {
      scope(guildId, actorId); identifier(jobId, 'job ID'); await model.init()
      return model.findOne({ guildId, actorId, jobId }).lean()
    },
    async get(id, guildId, actorId) {
      scope(guildId, actorId); identifier(id, 'restore point'); await model.init()
      return model.findOne({ _id: id, guildId, actorId }).lean()
    },
    async list(guildId, actorId) {
      scope(guildId, actorId); await model.init()
      return model.find({ guildId, actorId }).sort({ createdAt: -1, _id: -1 }).limit(20).lean()
    },
  }
}
