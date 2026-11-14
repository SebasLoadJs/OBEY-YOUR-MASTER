const { z } = require('zod')
const { PermissionFlagsBits: F, ChannelType } = require('discord.js')
const { field, channel, label, snowflake } = require('./fields')
const { openSetupSlots } = require('./slots')
const { openSetupChoices } = require('./choices')
const { openRecordsSetup } = require('./records')
const { openFormSetup, checkResources, parseFieldInput } = require('./form')
const { createSetupSettings } = require('./settings')
const { createSetupChannel } = require('./creator')

function jtcFields(n) {
  if (!Number.isInteger(n) || n < 1 || n > 100) throw Error('invalid_setup_definition')
  const p = `jtcsettings${n}`
  return {
    channel: channel(`${p}.channel`, '', 'Canal de entrada (vacío: desactivado)', 'Entry channel (empty: disabled)', { channelTypes: [2], send: false }),
    name: field(`${p}.channelname`, 'text', "{user}' Lounge", z.string().min(1).max(100), 'Nombre de salas temporales', 'Temporary room name', {
      maxInput: 100, hint: label('Usa {user} para el nombre del miembro.', 'Use {user} for the member name.'),
    }),
    parent: channel(`${p}.parent`, '', 'Categoría del nuevo canal de entrada', 'New entry channel category', { channelTypes: [4], send: false }),
  }
}

function jtcDefinition(n) {
  const fields = jtcFields(n), p = `jtcsettings${n}`
  const validate = async (values, access) => {
    if (!access.bot.permissions.has([F.ManageChannels, F.MoveMembers])) throw Error('setup_resource')
    if (values.channel) {
      const c = await access.guild.channels.fetch(values.channel)
      if (!c?.permissionsFor(access.bot)?.has([F.ViewChannel, F.Connect])) throw Error('setup_resource')
    }
  }
  return {
    title: label(`Crear salas · ${n}`, `Create rooms · ${n}`), store: 'jtcsettings', fields,
    publishLabel: label('Crear canal de entrada', 'Create entry channel'),
    description: label('Selecciona un canal de voz existente y guarda, o guarda sin canal y pulsa Crear canal de entrada para crear uno. Vaciar el canal y guardar desactiva ese acceso sin borrar salas abiertas. Si una creación queda incierta, selecciona el canal creado manualmente para resolverla.', 'Select an existing voice channel and save, or save without a channel and press Create entry channel to create one. Clearing the channel and saving disables that entry without deleting open rooms. If creation is uncertain, select the created channel manually to resolve it.'),
    validate,
    service(client, context) {
      const service = createSetupSettings(client.jtcsettings, { ...fields, pending: { path: `${p}.creationPending`, default: '', schema: z.string().max(24) } }, () => Boolean(client._shuttingDown), { [`${p}.guild`]: context.guildId })
      return { ...service, save: (id, patch, rev) => service.save(id, { ...patch, ...(patch.channel ? { pending: '' } : {}) }, rev) }
    },
    publish(client, context) {
      const defs = { ...fields, pending: { path: `${p}.creationPending`, default: '', schema: z.string().max(24) } }
      const service = createSetupSettings(client.jtcsettings, defs, () => false, { [`${p}.guild`]: context.guildId })
      const snapshot = v => ({ ...v, channelId: v.values.channel, pending: v.values.pending })
      return createSetupChannel(client, context, {
        key: p,
        read: async () => snapshot(await service.read(context.guildId)),
        save: async (v, patch) => snapshot(await service.save(context.guildId, { ...(patch.channelId !== undefined ? { channel: patch.channelId } : {}), ...(patch.pending !== undefined ? { pending: patch.pending } : {}) }, v.revision)),
        validate: async (access, v) => {
          await validate(v.values, access)
          if (!access.bot.permissions.has(F.ManageRoles)) throw Error('setup_resource')
          await checkResources(access, fields.parent, v.values.parent)
        },
        options: async (access, v) => ({
          name: `Crear sala ${n}`, type: ChannelType.GuildVoice, bitrate: Math.min(access.guild.maximumBitrate || 96000, 384000), userLimit: 4,
          ...(v.values.parent ? { parent: v.values.parent } : {}),
          permissionOverwrites: [
            { id: access.guild.id, allow: [F.ViewChannel, F.Connect], deny: [F.Speak] },
            { id: client.user.id, allow: [F.ViewChannel, F.Connect, F.Speak, F.ManageChannels, F.MoveMembers] },
          ],
        }),
      })
    },
  }
}

function openJtcSetup(client, origin) {
  return openSetupSlots(client, origin, {
    title: label('Crear salas de voz al entrar', 'Join to create voice rooms'), store: 'jtcsettings', prefix: 'jtcsettings',
    isUsed: entry => Boolean(entry.channel || entry.parent || entry.creationPending),
    open: (c, m, n) => openFormSetup(c, m, jtcDefinition(n)),
  })
}

const voiceTarget = { type: 'channel', channelTypes: [2, 13], send: false }
const voiceDefinitions = {
  messages: {
    title: label('Voz: mensajes de entrada', 'Voice: join messages'), store: 'joinvc', path: 'vcmessages',
    schema: z.array(z.object({ channelId: snowflake, textChannelId: snowflake, message: z.string().min(1).max(2000) }).passthrough()).max(1000),
    inputs: [{ id: 'channelId', label: label('ID del canal de voz', 'Voice channel ID'), max: 20 }, { id: 'textChannelId', label: label('ID del canal de texto', 'Text channel ID'), max: 20 }, { id: 'message', label: label('Mensaje', 'Message'), multiline: true, max: 2000 }],
    key: entry => entry.channelId, describe: entry => `${entry.channelId} → ${entry.textChannelId}\n${entry.message}`,
    parse: (data, previous) => ({ ...previous, channelId: data.channelId.trim(), textChannelId: data.textChannelId.trim(), message: data.message }),
    async validate(entry, access) { await checkResources(access, voiceTarget, entry.channelId); await checkResources(access, { type: 'channel' }, entry.textChannelId) },
  },
  roles: {
    title: label('Voz: roles de entrada', 'Voice: join roles'), store: 'joinvc', path: 'vcroles',
    schema: z.array(z.object({ channelId: snowflake, roleId: snowflake }).passthrough()).max(1000),
    inputs: [{ id: 'channelId', label: label('ID del canal de voz', 'Voice channel ID'), max: 20 }, { id: 'roleId', label: label('ID del rol', 'Role ID'), max: 20 }],
    key: entry => entry.channelId, describe: entry => `${entry.channelId} → ${entry.roleId}`,
    parse: (data, previous) => ({ ...previous, channelId: data.channelId.trim(), roleId: data.roleId.trim() }),
    async validate(entry, access) { await checkResources(access, voiceTarget, entry.channelId); await checkResources(access, { type: 'role', noAdmin: true }, entry.roleId) },
  },
}

const joinKinds = { username_contain: label('El nombre contiene', 'Username contains'), username_equal: label('El nombre coincide', 'Username equals'), userid: label('Usuario por ID', 'User by ID'), server_in_common: label('Pertenece a otro servidor', 'Belongs to another server'), server_not_in_common: label('No pertenece a otro servidor', 'Does not belong to another server'), noavatar: label('Sin avatar', 'No avatar') }

function joinDefinition(id) {
  if (!Object.hasOwn(joinKinds, id)) throw new Error('invalid_setup_definition')
  const dataSchema = id === 'noavatar' ? z.literal('enable') : ['userid', 'server_in_common', 'server_not_in_common'].includes(id) ? snowflake : z.string().min(1).max(100)
  const entrySchema = z.object({ data: dataSchema, action: z.enum(['kick', 'ban', 'timeout', 'setnickname']), days: z.number().int().min(0).max(7).optional(), time: z.number().int().positive().max(2419200000).optional(), nickname: z.string().min(1).max(32).optional() }).passthrough().refine(entry => entry.action === 'timeout' ? Boolean(entry.time) : entry.action === 'setnickname' ? Boolean(entry.nickname) : true)
  return {
    title: joinKinds[id], store: 'settings', path: `joinlist.${id}`,
    defaults: Object.fromEntries(Object.keys(joinKinds).map(key => [`joinlist.${key}`, []])), schema: z.array(entrySchema).max(1000),
    inputs: [{ id: 'data', label: label(id === 'noavatar' ? 'Escribe enable' : 'Nombre o ID', id === 'noavatar' ? 'Enter enable' : 'Name or ID'), max: 100 }, { id: 'action', label: label('kick / ban / timeout / setnickname', 'kick / ban / timeout / setnickname'), max: 11 }, { id: 'extra', label: label('Duración, apodo o días de borrado (0–7)', 'Duration, nickname or deletion days (0–7)'), max: 100, required: false, format: (_, record) => record?.action === 'timeout' ? record.time : record?.action === 'setnickname' ? record.nickname : record?.days }],
    key: entry => `${entry.data} | ${entry.action}`, describe: entry => `${entry.data}: ${entry.action}\n${entry.nickname || entry.time || entry.days || ''}`,
    parse(data, previous) {
      const record = { ...previous, data: data.data.trim().toLowerCase(), action: data.action.trim().toLowerCase() }
      if (record.action === 'timeout') record.time = data.extra.trim() ? parseFieldInput({ type: 'duration' }, data.extra) : previous?.time
      else if (record.action === 'setnickname') record.nickname = data.extra.trim() || previous?.nickname
      else record.days = data.extra.trim() ? Number(data.extra) : previous?.days || 0
      return record
    },
    validate(entry, access) {
      const permission = { kick: F.KickMembers, ban: F.BanMembers, timeout: F.ModerateMembers, setnickname: F.ManageNicknames }[entry.action]
      if (!access.bot.permissions.has(permission)) throw new Error('setup_resource')
    },
  }
}

function openVoiceRules(client, message, id) {
  if (id === 'joinvc') return openSetupChoices(client, message, label('Al entrar a voz', 'When joining voice'), Object.entries(voiceDefinitions).map(([key, definition]) => ({ id: key, title: definition.title, open: (client, message) => openRecordsSetup(client, message, definition) })))
  if (id === 'joinlist') return openSetupChoices(client, message, label('Reglas al entrar al servidor', 'Server join rules'), Object.entries(joinKinds).map(([key, title]) => ({ id: key, title, open: (client, message) => openRecordsSetup(client, message, joinDefinition(key)) })))
  throw new Error('invalid_setup_definition')
}

module.exports = { jtcDefinition, jtcFields, openJtcSetup, openVoiceRules, voiceDefinitions, joinDefinition }
