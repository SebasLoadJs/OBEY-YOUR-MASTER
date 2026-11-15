'use client'

import { useEffect, useState } from 'react'
import {
  Heart,
  ListMusic,
  Mic2,
  PanelRight,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { formatDuration, safeImageUrl } from '../../lib/api'
import type { LoopMode, PlayerState } from '../../lib/types'
import type { PlayerActionName } from '../../lib/use-music'
import { useArtworkColor } from '../../lib/use-artwork-color'

const FILTER_OPTIONS = [
  { id: 'off', label: 'Sin filtro' },
  { id: 'bassboost', label: 'Bass Boost' },
  { id: 'nightcore', label: 'Nightcore' },
  { id: 'vaporwave', label: 'Vaporwave' },
  { id: '8d', label: 'Audio 8D' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'soft', label: 'Suave' },
]

export function PlayerDock({
  state,
  elapsed,
  pending,
  isLiked,
  rightPanelOpen,
  lyricsOpen,
  onToggleRightPanel,
  onToggleLyrics,
  onOpenQueue,
  onToggleLike,
  onAction,
}: {
  state: PlayerState | null
  elapsed: number
  pending: boolean
  isLiked: boolean
  rightPanelOpen: boolean
  lyricsOpen?: boolean
  onToggleRightPanel: () => void
  onToggleLyrics?: () => void
  onOpenQueue?: () => void
  onToggleLike?: () => void
  onAction: (name: PlayerActionName, value?: unknown) => Promise<unknown>
}) {
  const track = state?.active ? state.current : null
  const artwork = safeImageUrl(track?.artworkUrl)
  const accentRgb = useArtworkColor(artwork)
  const total = track?.length || 0
  const isStream = Boolean(track?.isStream)
  const canSeek = Boolean(track && !isStream && track.isSeekable !== false && total > 0)

  const [seekingMs, setSeekingMs] = useState<number | null>(null)
  const [volumeDraft, setVolumeDraft] = useState<number>(state?.volume ?? 100)
  const [filtersOpen, setFiltersOpen] = useState(false)

  useEffect(() => {
    if (typeof state?.volume === 'number') {
      setVolumeDraft(state.volume)
    }
  }, [state?.volume])

  const displayElapsed = seekingMs !== null ? seekingMs : elapsed
  const progressPct = total > 0 ? Math.min(100, Math.max(0, (displayElapsed / total) * 100)) : 0

  const nextLoop = (): LoopMode => {
    if (state?.loop === 'none' || !state?.loop) return 'queue'
    if (state.loop === 'queue') return 'track'
    return 'none'
  }

  const VolumeIcon = volumeDraft === 0 ? VolumeX : volumeDraft < 50 ? Volume1 : Volume2

  return (
    <footer
      style={{
        borderTopColor: track ? `rgba(${accentRgb}, 0.28)` : undefined,
      }}
      className="relative z-30 flex h-[84px] shrink-0 items-center justify-between gap-4 border-t border-white/10 bg-[#0b0b0f]/95 px-4 backdrop-blur-md transition-colors duration-700"
    >
      {/* Left: Now playing track */}
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:max-w-[280px]">
        {artwork ? (
          <img
            src={artwork}
            alt={track?.title || 'Portada'}
            className="h-12 w-12 shrink-0 rounded-md object-cover shadow-md"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-zinc-800/80 text-zinc-500">
            <ListMusic className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">
            {track ? track.title : 'Nada sonando'}
          </p>
          <p className="truncate text-xs text-zinc-400">
            {track ? track.author : 'Selecciona una canción para empezar'}
          </p>
        </div>
        {track && onToggleLike ? (
          <button
            type="button"
            onClick={onToggleLike}
            title={isLiked ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            aria-label={isLiked ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            className={`rounded-full p-1.5 transition ${
              isLiked ? 'text-rose-500 hover:text-rose-400' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        ) : null}
      </div>

      {/* Center: Transport + Progress */}
      <div className="flex max-w-[540px] flex-[2] flex-col items-center gap-1.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={!track || pending}
            onClick={() => void onAction('shuffle')}
            title="Aleatorio"
            aria-label="Aleatorio"
            className={`rounded-full p-1.5 transition disabled:opacity-35 ${
              state?.shuffle ? 'text-rose-500' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={!track || pending}
            onClick={() => void onAction('previous')}
            title="Anterior"
            aria-label="Anterior"
            className="rounded-full p-1.5 text-zinc-300 transition hover:text-white disabled:opacity-35"
          >
            <SkipBack className="h-4 w-4 fill-current" />
          </button>

          <button
            type="button"
            disabled={!track || pending}
            onClick={() => void onAction('pause')}
            title={state?.paused ? 'Reanudar' : 'Pausar'}
            aria-label={state?.paused ? 'Reanudar' : 'Pausar'}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow transition hover:scale-105 active:scale-95 disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            {state?.paused || !track ? (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            ) : (
              <Pause className="h-4 w-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            disabled={!track || pending}
            onClick={() => void onAction('skip')}
            title="Siguiente"
            aria-label="Siguiente"
            className="rounded-full p-1.5 text-zinc-300 transition hover:text-white disabled:opacity-35"
          >
            <SkipForward className="h-4 w-4 fill-current" />
          </button>

          <button
            type="button"
            disabled={!track || pending}
            onClick={() => void onAction('loop', nextLoop())}
            title={`Repetir: ${state?.loop || 'none'}`}
            aria-label="Cambiar modo de repetición"
            className={`rounded-full p-1.5 transition disabled:opacity-35 ${
              state?.loop && state.loop !== 'none' ? 'text-rose-500' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {state?.loop === 'track' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
          </button>
        </div>

        <div className="hidden w-full items-center gap-2.5 sm:flex">
          <span className="w-10 text-right text-[11px] tabular-nums text-zinc-400">
            {formatDuration(displayElapsed, false)}
          </span>
          <div className="relative flex flex-1 items-center">
            <input
              type="range"
              min={0}
              max={total || 100}
              value={total > 0 ? Math.min(total, Math.round(displayElapsed)) : 0}
              disabled={!canSeek}
              aria-label="Progreso de la canción"
              onChange={(e) => setSeekingMs(Number(e.target.value))}
              onMouseUp={() => {
                if (seekingMs !== null) {
                  void onAction('seek', Math.round(seekingMs))
                  setSeekingMs(null)
                }
              }}
              onTouchEnd={() => {
                if (seekingMs !== null) {
                  void onAction('seek', Math.round(seekingMs))
                  setSeekingMs(null)
                }
              }}
              style={{
                background: `linear-gradient(to right, rgb(${accentRgb}) ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
              }}
              className="obey-range h-1 w-full cursor-pointer appearance-none rounded-full disabled:cursor-default disabled:opacity-40"
            />
          </div>
          <span className="w-10 text-[11px] tabular-nums text-zinc-400">
            {track ? formatDuration(total, isStream) : '0:00'}
          </span>
        </div>
      </div>

      {/* Right: Utilities & Volume */}
      <div className="hidden flex-1 items-center justify-end gap-2 md:flex md:max-w-[290px]">
        <div className="relative">
          <button
            type="button"
            disabled={!track}
            onClick={() => setFiltersOpen((prev) => !prev)}
            title="Filtros de audio"
            aria-label="Filtros de audio"
            className={`rounded-md p-2 transition disabled:opacity-35 ${
              state?.filter && state.filter !== 'none' && state.filter !== 'off'
                ? 'bg-rose-500/15 text-rose-400'
                : 'text-zinc-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          {filtersOpen ? (
            <div className="absolute bottom-12 right-0 z-40 w-44 rounded-xl border border-white/10 bg-[#16161c] p-1.5 shadow-2xl">
              <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Filtros de audio
              </p>
              {FILTER_OPTIONS.map((f) => {
                const active = (state?.filter || 'off') === f.id || (f.id === 'off' && state?.filter === 'none')
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFiltersOpen(false)
                      void onAction('filter', f.id)
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      active ? 'bg-rose-500/20 font-semibold text-rose-300' : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <span>{f.label}</span>
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-rose-400" /> : null}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          disabled={!track || pending}
          onClick={() => void onAction('autoplay')}
          title="Autoplay"
          aria-label="Autoplay"
          className={`rounded-md p-2 transition disabled:opacity-35 ${
            state?.autoplay ? 'bg-rose-500/15 text-rose-400' : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Sparkles className="h-4 w-4" />
        </button>

        {onOpenQueue ? (
          <button
            type="button"
            onClick={onOpenQueue}
            title="Ver cola"
            aria-label="Ver cola"
            className="rounded-md p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <ListMusic className="h-4 w-4" />
          </button>
        ) : null}

        {onToggleLyrics ? (
          <button
            type="button"
            disabled={!track}
            onClick={onToggleLyrics}
            title="Letras sincronizadas (Apple / Spotify)"
            aria-label="Abrir letras en pantalla completa"
            className={`rounded-md p-2 transition disabled:opacity-35 ${
              lyricsOpen ? 'bg-rose-500/20 text-rose-400' : 'text-zinc-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Mic2 className="h-4 w-4" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={onToggleRightPanel}
          title="Panel Ahora Suena"
          aria-label="Alternar panel derecho"
          className={`rounded-md p-2 transition ${
            rightPanelOpen ? 'bg-rose-500/15 text-rose-400' : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          {onToggleLyrics || rightPanelOpen ? <PanelRight className="h-4 w-4" /> : <Mic2 className="h-4 w-4" />}
        </button>

        {track ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void onAction('stop')}
            title="Detener y desconectar"
            aria-label="Detener y desconectar"
            className="rounded-md p-2 text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-35"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        ) : null}

        <div className="ml-1 flex items-center gap-1.5">
          <button
            type="button"
            disabled={!track}
            onClick={() => {
              const next = volumeDraft === 0 ? 100 : 0
              setVolumeDraft(next)
              void onAction('volume', next)
            }}
            title={volumeDraft === 0 ? 'Activar sonido' : 'Silenciar'}
            aria-label="Silenciar o activar sonido"
            className="rounded-md p-1.5 text-zinc-400 transition hover:text-white disabled:opacity-35"
          >
            <VolumeIcon className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={volumeDraft}
            disabled={!track}
            aria-label="Volumen"
            onChange={(e) => setVolumeDraft(Number(e.target.value))}
            onMouseUp={() => void onAction('volume', volumeDraft)}
            onTouchEnd={() => void onAction('volume', volumeDraft)}
            style={{
              background: `linear-gradient(to right, #f43f5e ${volumeDraft}%, rgba(255,255,255,0.14) ${volumeDraft}%)`,
            }}
            className="obey-range h-1 w-20 cursor-pointer appearance-none rounded-full bg-white/15 disabled:opacity-35"
          />
        </div>
      </div>
    </footer>
  )
}
