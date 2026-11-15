'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import {
  Eye,
  FileText,
  Hash,
  Loader2,
  MessageSquare,
  Mic,
  RefreshCw,
  Save,
  Server,
  Shield,
  ShieldAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'
import { CustomSelect } from '../CustomSelect'
import { ObeySwitch } from '../ui/Controls'

type GuildChannel = { id: string; name: string; type?: number; parentName?: string | null }
type LogValues = {
  defaultChannel?: string | null
  server?: string | null
  members?: string | null
  moderation?: string | null
  messages?: string | null
  voice?: string | null
  includeMessageContent?: boolean
  excludedChannelIds?: string[]
}

const CATEGORY_FIELDS: Array<{
  key: keyof Pick<LogValues, 'server' | 'members' | 'moderation' | 'messages' | 'voice'>
  label: string
  hint: string
  Icon: LucideIcon
  badgeClass: string
  borderClass: string
  dotClass: string
}> = [
  {
    key: 'server',
    label: 'Servidor',
    hint: 'Canales, roles, webhooks, invitaciones',
    Icon: Server,
    badgeClass: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
    borderClass: 'border-sky-500/20 hover:border-sky-500/35',
    dotClass: 'bg-sky-400',
  },
  {
    key: 'members',
    label: 'Miembros',
    hint: 'Entradas, salidas, apodos, cambios de roles',
    Icon: Users,
    badgeClass: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
    borderClass: 'border-emerald-500/20 hover:border-emerald-500/35',
    dotClass: 'bg-emerald-400',
  },
  {
    key: 'moderation',
    label: 'Moderación',
    hint: 'Baneos, expulsiones, timeouts, purgas',
    Icon: Shield,
    badgeClass: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
    borderClass: 'border-rose-500/20 hover:border-rose-500/35',
    dotClass: 'bg-rose-400',
  },
  {
    key: 'messages',
    label: 'Mensajes',
    hint: 'Ediciones, borrados, adjuntos',
    Icon: MessageSquare,
    badgeClass: 'border-violet-500/30 bg-violet-500/15 text-violet-300',
    borderClass: 'border-violet-500/20 hover:border-violet-500/35',
    dotClass: 'bg-violet-400',
  },
  {
    key: 'voice',
    label: 'Voz',
    hint: 'Entradas, salidas, movimientos, muteo servidor',
    Icon: Mic,
    badgeClass: 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300',
    borderClass: 'border-cyan-500/20 hover:border-cyan-500/35',
    dotClass: 'bg-cyan-400',
  },
]

export function LogsModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [defaultChannel, setDefaultChannel] = useState('')
  const [categories, setCategories] = useState<Record<string, string>>({
    server: '',
    members: '',
    moderation: '',
    messages: '',
    voice: '',
  })
  const [includeMessageContent, setIncludeMessageContent] = useState(true)
  const [excludedIds, setExcludedIds] = useState<string[]>([])
  const [channels, setChannels] = useState<GuildChannel[]>([])
  const [revision, setRevision] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cfgRes, chRes] = await Promise.all([
        request<{ values?: LogValues; config?: LogValues; revision?: string }>(`/api/guilds/${guildId}/logs/config`),
        request<{ channels?: GuildChannel[] }>(`/api/guilds/${guildId}/logs/channels`).catch(() => ({ channels: [] })),
      ])
      const vals = cfgRes.values || cfgRes.config || {}
      setDefaultChannel(vals.defaultChannel || '')
      setCategories({
        server: vals.server || '',
        members: vals.members || '',
        moderation: vals.moderation || '',
        messages: vals.messages || '',
        voice: vals.voice || '',
      })
      setIncludeMessageContent(vals.includeMessageContent !== false)
      setExcludedIds(Array.isArray(vals.excludedChannelIds) ? vals.excludedChannelIds : [])
      setRevision(cfgRes.revision || '')
      setChannels(Array.isArray(chRes.channels) ? chRes.channels : [])
    } catch {
      // ignore load failure
    } finally {
      setLoading(false)
    }
  }, [guildId])

  useEffect(() => {
    void load()
  }, [load])

  const addExcluded = (id: string) => {
    const clean = id.trim()
    if (!clean || excludedIds.includes(clean)) return
    setExcludedIds((prev) => [...prev, clean])
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    const finalExcluded = Array.from(new Set(excludedIds))
    try {
      const res = await request<{ revision?: string }>(`/api/guilds/${guildId}/logs/config`, {
        method: 'PUT',
        csrfToken,
        body: {
          revision,
          patch: {
            defaultChannel: defaultChannel.trim() || null,
            server: categories.server.trim() || null,
            members: categories.members.trim() || null,
            moderation: categories.moderation.trim() || null,
            messages: categories.messages.trim() || null,
            voice: categories.voice.trim() || null,
            includeMessageContent,
            excludedChannelIds: finalExcluded,
          },
        },
      })
      if (res.revision) setRevision(res.revision)
      setExcludedIds(finalExcluded)
      setNotice('Configuración de logs actualizada correctamente.')
      toast.success('Configuración de logs actualizada')
    } catch {
      setNotice('No se pudo guardar la configuración de logs.')
      toast.error('No se pudo guardar la configuración de logs')
    } finally {
      setSaving(false)
    }
  }

  const channelName = (id: string) => channels.find((c) => c.id === id)?.name || id

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Registros y Auditoría (Logs)</h1>
            <p className="text-xs text-zinc-400">
              Canal principal, rutas por categoría, privacidad de contenido y exclusiones
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando configuración de logs…
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-white/10 bg-[#121217] p-6">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">Canal principal de logs</label>
            <div className="mt-1.5">
              <CustomSelect
                ariaLabel="Canal principal de logs"
                value={defaultChannel}
                onChange={setDefaultChannel}
                placeholder={channels.length === 0 ? 'Sin canales disponibles (pulsa Actualizar)' : 'Sin canal principal'}
                options={[
                  {
                    value: '',
                    label: channels.length === 0 ? 'Sin canales disponibles (pulsa Actualizar)' : 'Sin canal principal',
                  },
                  ...(defaultChannel && !channels.some((c) => c.id === defaultChannel)
                    ? [{ value: defaultChannel, label: 'Canal actual seleccionado' }]
                    : []),
                  ...channels.map((ch) => ({
                    value: ch.id,
                    label: `#${ch.name}`,
                    subtitle: ch.parentName || undefined,
                  })),
                ]}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Consejo: usa un canal donde <code className="text-zinc-300">@everyone</code> no tenga permiso de ver mensajes para que los eventos de canales privados muestren todo sin omitirse.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Canales específicos por categoría (opcional)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {CATEGORY_FIELDS.map((cat) => {
                const currentCat = categories[cat.key] || ''
                const CategoryIcon = cat.Icon
                const isCustomRouted = Boolean(currentCat)
                return (
                  <div
                    key={cat.key}
                    className={`rounded-xl border bg-white/[0.02] p-3.5 transition ${cat.borderClass}`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${cat.badgeClass}`}>
                          <CategoryIcon className="h-3.5 w-3.5" />
                        </span>
                        <label className="block text-xs font-semibold text-white">{cat.label}</label>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          isCustomRouted
                            ? cat.badgeClass
                            : 'border-white/10 bg-white/[0.03] text-zinc-400'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isCustomRouted ? cat.dotClass : 'bg-zinc-500'
                          }`}
                        />
                        {isCustomRouted ? 'Canal propio' : 'Principal'}
                      </span>
                    </div>
                    <p className="mb-2.5 text-[11px] text-zinc-400">{cat.hint}</p>
                    <CustomSelect
                      variant="compact"
                      ariaLabel={`Canal para ${cat.label}`}
                      value={currentCat}
                      onChange={(val) => setCategories((prev) => ({ ...prev, [cat.key]: val }))}
                      placeholder="Usar canal principal"
                      options={[
                        { value: '', label: 'Usar canal principal' },
                        ...(currentCat && !channels.some((c) => c.id === currentCat)
                          ? [{ value: currentCat, label: 'Canal actual seleccionado' }]
                          : []),
                        ...channels.map((ch) => ({
                          value: ch.id,
                          label: `#${ch.name}`,
                          subtitle: ch.parentName || undefined,
                        })),
                      ]}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3.5 transition hover:border-rose-500/30">
            <div className="flex items-start gap-3">
              <Eye className="mt-0.5 h-4 w-4 text-rose-400" />
              <div>
                <p className="text-sm font-medium text-white">Incluir contenido de mensajes</p>
                <p className="text-xs text-zinc-400">
                  Muestra el texto original y archivos al registrar ediciones o mensajes eliminados
                </p>
              </div>
            </div>
            <ObeySwitch
              checked={includeMessageContent}
              onChange={setIncludeMessageContent}
              ariaLabel="Incluir contenido de mensajes"
            />
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <ShieldAlert className="h-3.5 w-3.5 text-zinc-400" />
              Canales excluidos del registro
            </label>
            <CustomSelect
              ariaLabel="Añadir canal excluido del registro"
              value=""
              disabled={channels.filter((ch) => !excludedIds.includes(ch.id)).length === 0}
              onChange={(val) => {
                if (val) addExcluded(val)
              }}
              placeholder={
                channels.length === 0
                  ? 'Sin canales disponibles (pulsa Actualizar)'
                  : channels.filter((ch) => !excludedIds.includes(ch.id)).length === 0
                    ? 'Todos los canales disponibles ya están excluidos'
                    : 'Añadir canal a excluir…'
              }
              options={[
                {
                  value: '',
                  label:
                    channels.length === 0
                      ? 'Sin canales disponibles (pulsa Actualizar)'
                      : channels.filter((ch) => !excludedIds.includes(ch.id)).length === 0
                        ? 'Todos los canales disponibles ya están excluidos'
                        : 'Añadir canal a excluir…',
                },
                ...channels
                  .filter((ch) => !excludedIds.includes(ch.id))
                  .map((ch) => ({
                    value: ch.id,
                    label: `#${ch.name}`,
                    subtitle: ch.parentName || undefined,
                  })),
              ]}
            />

            {excludedIds.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {excludedIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-200"
                  >
                    <Hash className="h-3 w-3 text-rose-400" />
                    {channelName(id)}
                    <button
                      type="button"
                      onClick={() => setExcludedIds((prev) => prev.filter((item) => item !== id))}
                      className="rounded-full p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                      aria-label={`Quitar ${channelName(id)}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {notice ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-200">{notice}</p>
          ) : null}

          <div className="flex justify-end">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Guardando…' : 'Guardar logs'}
            </motion.button>
          </div>
        </form>
      )}
    </motion.div>
  )
}
