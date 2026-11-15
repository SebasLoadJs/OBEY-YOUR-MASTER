'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Check, Loader2, Save, Sliders } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

type SettingsState = {
  prefix: string
  language: string
  djRoleId: string
  defaultVolume: number
  defaultEqualizer: string
  defaultAutoplay: boolean
}

const DEFAULT_SETTINGS: SettingsState = {
  prefix: '!',
  language: 'es',
  djRoleId: '',
  defaultVolume: 80,
  defaultEqualizer: 'off',
  defaultAutoplay: false,
}

export function ServerSettingsModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [form, setForm] = useState<SettingsState>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    request<Record<string, unknown>>(`/api/guild/${guildId}/overview`)
      .then((data) => {
        if (cancelled) return
        setForm({
          prefix: typeof data.prefix === 'string' ? data.prefix : '!',
          language: typeof data.language === 'string' ? data.language : 'es',
          djRoleId: Array.isArray(data.djRoles) && typeof data.djRoles[0] === 'string' ? data.djRoles[0] : '',
          defaultVolume: typeof data.defaultVolume === 'number' ? data.defaultVolume : 80,
          defaultEqualizer: typeof data.defaultEqualizer === 'string' ? data.defaultEqualizer : 'off',
          defaultAutoplay: Boolean(data.defaultAutoplay),
        })
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guildId])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      await request(`/dashboard/${guildId}`, {
        method: 'POST',
        csrfToken,
        body: {
          prefix: form.prefix,
          language: form.language,
          djRoleId: form.djRoleId,
          volume: form.defaultVolume,
          equalizer: form.defaultEqualizer,
          autoplay: form.defaultAutoplay,
        },
      })
      setNotice('Ajustes guardados correctamente en el servidor.')
      toast.success('Ajustes guardados correctamente')
    } catch {
      setNotice('No pude guardar los ajustes. Verifica tus permisos o la conexión con el bot.')
      toast.error('Error al guardar los ajustes')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Sliders className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Ajustes Generales y Música</h1>
          <p className="text-xs text-zinc-400">Prefijo, idioma, rol DJ y valores predeterminados de audio</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando configuración del servidor…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-white/10 bg-[#121217] p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-300">Prefijo de comandos texto</label>
              <input
                type="text"
                maxLength={5}
                value={form.prefix}
                onChange={(e) => setForm((f) => ({ ...f, prefix: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">Idioma del bot</label>
              <select
                value={form.language}
                onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">ID de Rol DJ (opcional)</label>
              <input
                type="text"
                value={form.djRoleId}
                onChange={(e) => setForm((f) => ({ ...f, djRoleId: e.target.value }))}
                placeholder="Ej. 123456789012345678"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">Ecualizador predeterminado</label>
              <select
                value={form.defaultEqualizer}
                onChange={(e) => setForm((f) => ({ ...f, defaultEqualizer: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
              >
                <option value="off">Sin filtro</option>
                <option value="bassboost">Bass Boost</option>
                <option value="nightcore">Nightcore</option>
                <option value="vaporwave">Vaporwave</option>
                <option value="soft">Suave</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-300">Volumen inicial al conectar</label>
              <span className="text-xs font-bold text-rose-400">{form.defaultVolume}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={form.defaultVolume}
              onChange={(e) => setForm((f) => ({ ...f, defaultVolume: Number(e.target.value) }))}
              className="obey-range mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-white">Autoplay al terminar la cola</p>
              <p className="text-xs text-zinc-400">Añade canciones relacionadas automáticamente</p>
            </div>
            <input
              type="checkbox"
              checked={form.defaultAutoplay}
              onChange={(e) => setForm((f) => ({ ...f, defaultAutoplay: e.target.checked }))}
              className="h-4 w-4 accent-rose-500"
            />
          </label>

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
              className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Guardando…' : 'Guardar ajustes'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
