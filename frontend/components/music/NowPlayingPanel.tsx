'use client'

import { useEffect, useMemo, useState } from 'react'
import { Disc3, Heart, Maximize2, Minimize2, Mic2, Radio, User2, X } from 'lucide-react'
import { formatSourceName, request, safeImageUrl } from '../../lib/api'
import type { LyricsResponse, PlayerState } from '../../lib/types'

export function NowPlayingPanel({
  guildId,
  state,
  elapsed,
  isLiked,
  onToggleLike,
  onClose,
}: {
  guildId: string
  state: PlayerState | null
  elapsed: number
  isLiked: boolean
  onToggleLike: () => void
  onClose: () => void
}) {
  const track = state?.active ? state.current : null
  const artwork = safeImageUrl(track?.artworkUrl)
  const [lyrics, setLyrics] = useState<LyricsResponse | null>(null)
  const [lyricsLoading, setLyricsLoading] = useState(false)
  const [lyricsExpanded, setLyricsExpanded] = useState(false)

  useEffect(() => {
    if (!guildId || !track) {
      setLyrics(null)
      return
    }
    let cancelled = false
    setLyricsLoading(true)
    request< { success: boolean; data?: LyricsResponse } | LyricsResponse >(`/api/music/lyrics/${guildId}`)
      .then((res) => {
        if (cancelled) return
        const payload = res && 'data' in res && res.data ? res.data : (res as LyricsResponse)
        setLyrics(payload)
      })
      .catch(() => {
        if (!cancelled) setLyrics({ status: 'unavailable' })
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guildId, state?.playbackId, track?.title, track?.author])

  const activeLineIndex = useMemo(() => {
    if (lyrics?.status !== 'ready' || lyrics.mode !== 'synced' || !lyrics.lines?.length) return -1
    let idx = -1
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].ms <= elapsed + 250) idx = i
      else break
    }
    return idx
  }, [lyrics, elapsed])

  const previewLines = useMemo(() => {
    if (lyrics?.status !== 'ready') return []
    if (lyrics.mode === 'synced' && lyrics.lines?.length) {
      if (lyricsExpanded) return lyrics.lines.map((line, idx) => ({ key: `${line.ms}-${idx}`, text: line.text, active: idx === activeLineIndex }))
      const center = Math.max(0, activeLineIndex)
      const start = Math.max(0, center - 1)
      return lyrics.lines.slice(start, start + 5).map((line, offset) => ({
        key: `${line.ms}-${start + offset}`,
        text: line.text,
        active: start + offset === activeLineIndex,
      }))
    }
    const raw = (lyrics.text || '').split('\n').filter(Boolean)
    const slice = lyricsExpanded ? raw : raw.slice(0, 6)
    return slice.map((text, idx) => ({ key: `plain-${idx}`, text, active: false }))
  }, [lyrics, lyricsExpanded, activeLineIndex])

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-white/10 bg-[#101014] p-4 lg:w-[320px] xl:w-[350px]">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Ahora suena</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel derecho"
          className="rounded-md p-1 text-zinc-400 transition hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!track ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
          <Disc3 className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">Sin reproducción activa</p>
          <p className="mt-1 text-xs text-zinc-500">
            Busca una canción o elige una playlist para ver la portada, letras y detalles.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Cover + Title */}
          <div>
            {artwork ? (
              <img
                src={artwork}
                alt={track.title}
                className="aspect-square w-full rounded-xl object-cover shadow-xl"
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-zinc-800/80 text-zinc-500">
                <Disc3 className="h-14 w-14" />
              </div>
            )}

            <div className="mt-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold text-white">{track.title}</h3>
                <p className="truncate text-sm text-zinc-400">{track.author}</p>
              </div>
              <button
                type="button"
                onClick={onToggleLike}
                aria-label={isLiked ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                className={`mt-1 shrink-0 rounded-full p-1.5 transition ${
                  isLiked ? 'text-rose-500' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-medium text-zinc-200">
                <Radio className="h-3 w-3 text-rose-400" />
                {formatSourceName(track.sourceName)}
              </span>
              {track.requester ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-zinc-300">
                  <User2 className="h-3 w-3 text-zinc-400" />
                  Pedido por <strong className="font-medium text-white">{track.requester}</strong>
                </span>
              ) : null}
            </div>
          </div>

          {/* Lyrics Preview Card (Kennyy-inspired) */}
          <div className="rounded-xl bg-gradient-to-br from-rose-900/65 via-rose-950/55 to-[#171219] p-4 ring-1 ring-white/10">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                <Mic2 className="h-3.5 w-3.5" />
                {lyrics?.mode === 'synced' ? 'Letra sincronizada' : 'Vista previa de letra'}
              </span>
              {lyrics?.status === 'ready' ? (
                <button
                  type="button"
                  onClick={() => setLyricsExpanded((prev) => !prev)}
                  aria-label={lyricsExpanded ? 'Contraer letra' : 'Expandir letra'}
                  className="rounded-md p-1 text-rose-200/80 transition hover:bg-white/10 hover:text-white"
                >
                  {lyricsExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
              ) : null}
            </div>

            {lyricsLoading ? (
              <p className="text-xs text-rose-100/60">Buscando letra…</p>
            ) : lyrics?.status === 'ready' && previewLines.length > 0 ? (
              <div className={`space-y-1.5 ${lyricsExpanded ? 'max-h-72 overflow-y-auto pr-1' : ''}`}>
                {previewLines.map((line) => (
                  <p
                    key={line.key}
                    className={`text-sm leading-snug transition-colors ${
                      line.active
                        ? 'font-bold text-white'
                        : lyrics.mode === 'synced'
                          ? 'text-rose-100/55'
                          : 'text-rose-100/85'
                    }`}
                  >
                    {line.text || '♪'}
                  </p>
                ))}
              </div>
            ) : lyrics?.status === 'stream' ? (
              <p className="text-xs text-rose-100/70">Las transmisiones en vivo no tienen letra disponible.</p>
            ) : (
              <p className="text-xs text-rose-100/70">No encontramos letra para esta canción.</p>
            )}
          </div>

          {/* About / Session details */}
          <div className="rounded-xl border border-white/10 bg-[#16161b] p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Detalles de la pista</h4>
            <dl className="mt-2.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">Artista</dt>
                <dd className="truncate font-medium text-zinc-200">{track.author}</dd>
              </div>
              {track.albumName ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Álbum</dt>
                  <dd className="truncate font-medium text-zinc-200">{track.albumName}</dd>
                </div>
              ) : null}
              {track.releaseDate ? (
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-500">Lanzamiento</dt>
                  <dd className="font-medium text-zinc-200">{track.releaseDate}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">Nodo de audio</dt>
                <dd className="font-medium text-zinc-200">
                  {state?.node?.name || state?.node?.id || 'Lavalink'}
                  {typeof state?.node?.ping === 'number' ? ` · ${state.node.ping}ms` : ''}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </aside>
  )
}
