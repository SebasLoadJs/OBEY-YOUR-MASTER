'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Check, Send, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { request, safeImageUrl } from '../../lib/api'

export function EmbedBuilderModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [channels, setChannels] = useState<Array<{ id: string; name: string }>>([])
  const [channelId, setChannelId] = useState('')
  const [title, setTitle] = useState('Anuncio de la comunidad')
  const [description, setDescription] = useState('¡Bienvenidos! Recuerden revisar las reglas y unirse al canal de música.')
  const [color, setColor] = useState('#f43f5e')
  const [footer, setFooter] = useState('OBEY YOUR MASTER')
  const [imageUrl, setImageUrl] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    request<{ channels?: Array<{ id: string; name: string }> }>(`/api/guilds/${guildId}/embeds/channels`)
      .then((res) => {
        const list = res.channels || []
        setChannels(list)
        if (list[0]) setChannelId(list[0].id)
      })
      .catch(() => setChannels([]))
  }, [guildId])

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    setSending(true)
    setNotice(null)
    try {
      await request(`/api/guilds/${guildId}/embeds/send`, {
        method: 'POST',
        csrfToken,
        body: { channelId, title, description, color, footer, imageUrl },
      })
      setNotice('Embed enviado correctamente al canal seleccionado.')
      toast.success('Embed enviado a Discord')
    } catch {
      setNotice('No se pudo enviar el embed. Verifica el canal y permisos del bot.')
      toast.error('No se pudo enviar el embed')
    } finally {
      setSending(false)
    }
  }

  const validImage = safeImageUrl(imageUrl)

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Creador de Embeds</h1>
          <p className="text-xs text-zinc-400">Diseña anuncios con vista previa en vivo y envíalos a Discord</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSend} className="space-y-4 rounded-2xl border border-white/10 bg-[#121217] p-6">
          <div className="grid gap-4 sm:grid-cols-[1fr_110px]">
            <div>
              <label className="block text-xs font-semibold text-zinc-300">Canal destino</label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3 py-2 text-sm text-white"
              >
                <option value="">Selecciona canal…</option>
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300">Color</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="mt-1.5 h-[38px] w-full cursor-pointer rounded-xl border border-white/10 bg-[#181820] p-1"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300">Título</label>
            <input
              type="text"
              maxLength={256}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-300">Descripción</label>
            <textarea
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] p-3.5 text-sm text-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-300">Pie de página (Footer)</label>
              <input
                type="text"
                maxLength={200}
                value={footer}
                onChange={(e) => setFooter(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300">URL de imagen (opcional)</label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500"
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
              disabled={sending}
              className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Enviando…' : 'Enviar a Discord'}
            </button>
          </div>
        </form>

        {/* Live Discord Embed Preview */}
        <div className="rounded-2xl border border-white/10 bg-[#1a1b20] p-6">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Vista previa en Discord
          </p>
          <div className="flex gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500 text-xs font-black text-white">
              O
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">OBEY</span>
                <span className="rounded bg-[#5865F2] px-1.5 py-0.5 text-[10px] font-bold text-white">APP</span>
                <span className="text-[11px] text-zinc-400">Hoy a las 02:45</span>
              </div>

              <div
                className="mt-2 rounded-r-lg border-l-4 bg-[#2b2d31] p-4"
                style={{ borderLeftColor: color }}
              >
                {title ? <p className="text-sm font-bold text-white">{title}</p> : null}
                {description ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-200">{description}</p>
                ) : null}
                {validImage ? (
                  <img src={validImage} alt="Preview" className="mt-3 max-h-52 rounded-lg object-cover" />
                ) : null}
                {footer ? <p className="mt-3 text-[11px] text-zinc-400">{footer}</p> : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
