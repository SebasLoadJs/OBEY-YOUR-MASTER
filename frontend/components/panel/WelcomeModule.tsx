'use client'

import { useEffect, useState } from 'react'
import { Eye, Loader2, Send, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

type ChannelOption = { id: string; name: string }

export function WelcomeModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [channels, setChannels] = useState<ChannelOption[]>([])
  const [channelId, setChannelId] = useState('')
  const [message, setMessage] = useState('¡Bienvenido {user} a **{server}**! Ahora somos {memberCount} miembros.')
  const [revision, setRevision] = useState('')
  const [previewText, setPreviewText] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    request<{
      channels?: ChannelOption[]
      configuration?: { draft?: { channelId?: string; message?: string }; published?: { channelId?: string; message?: string }; revision?: string }
    }>(`/api/guilds/${guildId}/modules/welcome/editor`)
      .then((res) => {
        if (cancelled) return
        setChannels(res.channels || [])
        const active = res.configuration?.draft || res.configuration?.published
        if (active?.channelId) setChannelId(active.channelId)
        if (active?.message) setMessage(active.message)
        if (res.configuration?.revision) setRevision(res.configuration.revision)
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guildId])

  const handlePreview = async () => {
    try {
      const res = await request<{ preview?: { content?: string } }>(`/api/guilds/${guildId}/modules/welcome/preview`, {
        method: 'POST',
        csrfToken,
        body: { channelId, message, revision },
      })
      setPreviewText(res.preview?.content || message)
    } catch {
      setNotice('No se pudo generar la vista previa.')
    }
  }

  const handlePublish = async () => {
    setSaving(true)
    setNotice(null)
    try {
      const res = await request<{ revision?: string }>(`/api/guilds/${guildId}/modules/welcome/publish`, {
        method: 'POST',
        csrfToken,
        body: { channelId, message, revision },
      })
      if (res.revision) setRevision(res.revision)
      setNotice('Configuración de bienvenida publicada.')
      toast.success('Bienvenida publicada')
    } catch {
      setNotice('No se pudo publicar la bienvenida.')
      toast.error('No se pudo publicar la bienvenida')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <UserPlus className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Bienvenida del Servidor</h1>
          <p className="text-xs text-zinc-400">Canal de entrada, mensaje con variables y publicación</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando editor de bienvenida…
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#121217] p-6">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">Canal de bienvenida</label>
            <select
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
            >
              <option value="">Selecciona un canal…</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  #{ch.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300">Mensaje de bienvenida</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] p-3.5 text-sm text-white"
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Variables disponibles: <code>{'{user}'}</code>, <code>{'{server}'}</code>, <code>{'{memberCount}'}</code>
            </p>
          </div>

          {previewText ? (
            <div className="rounded-xl border border-white/10 bg-[#1a1a22] p-4">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-rose-400">Vista previa</p>
              <p className="text-sm text-zinc-100">{previewText}</p>
            </div>
          ) : null}

          {notice ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-200">{notice}</p>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              <Eye className="h-3.5 w-3.5" />
              Vista previa
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {saving ? 'Publicando…' : 'Publicar bienvenida'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
