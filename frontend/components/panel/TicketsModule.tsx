'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Check, Loader2, Save, Ticket } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

type TicketConfig = {
  enabled: boolean
  categoryId: string
  staffRoleId: string
  panelChannelId: string
  title: string
  description: string
}

type TicketRow = {
  ticketNumber?: number
  channelId: string
  userId: string
  status: string
  topic?: string
}

const EMPTY_CONFIG: TicketConfig = {
  enabled: false,
  categoryId: '',
  staffRoleId: '',
  panelChannelId: '',
  title: 'Centro de Soporte',
  description: 'Abre un ticket para recibir ayuda privada del equipo.',
}

export function TicketsModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [config, setConfig] = useState<TicketConfig>(EMPTY_CONFIG)
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const [channels, setChannels] = useState<Array<{ id: string; name: string; type: number }>>([])
  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    request<{
      config?: TicketConfig
      tickets?: TicketRow[]
      channels?: Array<{ id: string; name: string; type: number }>
      roles?: Array<{ id: string; name: string }>
    }>(`/api/guilds/${guildId}/tickets`)
      .then((res) => {
        if (cancelled) return
        if (res.config) setConfig(res.config)
        setTickets(res.tickets || [])
        setChannels(res.channels || [])
        setRoles(res.roles || [])
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guildId])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      await request(`/api/guilds/${guildId}/tickets/config`, {
        method: 'PUT',
        csrfToken,
        body: config,
      })
      setNotice('Configuración de tickets actualizada.')
      toast.success('Configuración de tickets actualizada')
    } catch {
      setNotice('No se pudo guardar la configuración de tickets.')
      toast.error('No se pudo guardar la configuración de tickets')
    } finally {
      setSaving(false)
    }
  }

  const textChannels = channels.filter((c) => c.type === 0)
  const categories = channels.filter((c) => c.type === 4)

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Ticket className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Sistema de Tickets</h1>
          <p className="text-xs text-zinc-400">Categoría, rol de soporte, panel y tickets recientes</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando tickets…
        </div>
      ) : (
        <>
          <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-white/10 bg-[#121217] p-6">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white">Activar sistema de tickets</p>
                <p className="text-xs text-zinc-400">Permite abrir tickets desde el panel en Discord</p>
              </div>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((c) => ({ ...c, enabled: e.target.checked }))}
                className="h-4 w-4 accent-rose-500"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300">Categoría de tickets</label>
                <select
                  value={config.categoryId}
                  onChange={(e) => setConfig((c) => ({ ...c, categoryId: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3 py-2 text-sm text-white"
                >
                  <option value="">Sin categoría</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300">Canal del panel</label>
                <select
                  value={config.panelChannelId}
                  onChange={(e) => setConfig((c) => ({ ...c, panelChannelId: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3 py-2 text-sm text-white"
                >
                  <option value="">Selecciona canal…</option>
                  {textChannels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      #{ch.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300">Rol de Staff</label>
                <select
                  value={config.staffRoleId}
                  onChange={(e) => setConfig((c) => ({ ...c, staffRoleId: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3 py-2 text-sm text-white"
                >
                  <option value="">Selecciona rol…</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-300">Título del panel</label>
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => setConfig((c) => ({ ...c, title: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300">Descripción</label>
                <input
                  type="text"
                  value={config.description}
                  onChange={(e) => setConfig((c) => ({ ...c, description: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            {notice ? (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                <Check className="h-4 w-4 shrink-0" />
                {notice}
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Guardando…' : 'Guardar tickets'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-white/10 bg-[#121217] p-6">
            <h2 className="mb-3 text-sm font-bold text-white">Tickets recientes</h2>
            {tickets.length === 0 ? (
              <p className="text-xs text-zinc-500">No hay tickets registrados todavía.</p>
            ) : (
              <div className="space-y-2">
                {tickets.map((t, idx) => (
                  <div
                    key={`${t.channelId}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">Ticket #{t.ticketNumber || idx + 1}</span>
                      <span className="ml-2 text-zinc-400">{t.topic || 'Soporte general'}</span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        t.status === 'open'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : t.status === 'claimed'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-white/5 text-zinc-400'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
