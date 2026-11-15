'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { FileText, Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

export function LogsModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [defaultChannel, setDefaultChannel] = useState('')
  const [includeMessageContent, setIncludeMessageContent] = useState(false)
  const [excludedRaw, setExcludedRaw] = useState('')
  const [revision, setRevision] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    request<{
      config?: { defaultChannel?: string; includeMessageContent?: boolean; excludedChannelIds?: string[] }
      revision?: string
    }>(`/api/guilds/${guildId}/logs/config`)
      .then((res) => {
        if (cancelled) return
        setDefaultChannel(res.config?.defaultChannel || '')
        setIncludeMessageContent(Boolean(res.config?.includeMessageContent))
        setExcludedRaw((res.config?.excludedChannelIds || []).join(', '))
        setRevision(res.revision || '')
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
    const excludedChannelIds = excludedRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      const res = await request<{ revision?: string }>(`/api/guilds/${guildId}/logs/config`, {
        method: 'PUT',
        csrfToken,
        body: {
          revision,
          patch: {
            defaultChannel: defaultChannel || null,
            includeMessageContent,
            excludedChannelIds,
          },
        },
      })
      if (res.revision) setRevision(res.revision)
      setNotice('Configuración de logs actualizada.')
      toast.success('Configuración de logs actualizada')
    } catch {
      setNotice('No se pudo guardar la configuración de logs.')
      toast.error('No se pudo guardar la configuración de logs')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <FileText className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Registros y Auditoría (Logs)</h1>
          <p className="text-xs text-zinc-400">Canal principal de logs, privacidad de mensajes y canales excluidos</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando registros…
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-white/10 bg-[#121217] p-6">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">ID del canal de logs por defecto</label>
            <input
              type="text"
              value={defaultChannel}
              onChange={(e) => setDefaultChannel(e.target.value)}
              placeholder="Ej. 123456789012345678"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-white">Incluir contenido de mensajes</p>
              <p className="text-xs text-zinc-400">Muestra el texto original al registrar ediciones o borrados</p>
            </div>
            <input
              type="checkbox"
              checked={includeMessageContent}
              onChange={(e) => setIncludeMessageContent(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
          </label>

          <div>
            <label className="block text-xs font-semibold text-zinc-300">IDs de canales excluidos (separados por coma)</label>
            <input
              type="text"
              value={excludedRaw}
              onChange={(e) => setExcludedRaw(e.target.value)}
              placeholder="Ej. 111111111111111111, 222222222222222222"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500"
            />
          </div>

          {notice ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-200">{notice}</p>
          ) : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Guardando…' : 'Guardar logs'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
