'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Disc3, Heart, ListMusic, Maximize2, Minimize2, Mic2, Play, RotateCcw, User2, X } from 'lucide-react'
import { formatDuration, formatSourceName, safeImageUrl } from '../../lib/api'
import type { LyricsResponse, PlayerState } from '../../lib/types'
import { useArtworkColor } from '../../lib/use-artwork-color'
import {
  computeLineTiming,
  findActiveLyricIndex,
  useLyrics,
  useLyricSyncOffset,
} from '../../lib/use-lyrics'
import { useSmoothElapsedReader } from '../../lib/use-music'
import { AnimatedLyricLine } from './AnimatedLyricLine'
import { PlatformIcon } from './PlatformIcons'

export function NowPlayingPanel({
  guildId,
  state,
  elapsed,
  isLiked,
  lyrics: externalLyrics,
  lyricsLoading: externalLyricsLoading,
  onToggleLike,
  onSeek,
  onJump,
  onOpenFullLyrics,
  onOpenArtist,
  onOpenQueue,
  onClose,
}: {
  guildId: string
  state: PlayerState | null
  elapsed: number
  isLiked: boolean
  lyrics?: LyricsResponse | null
  lyricsLoading?: boolean
  onToggleLike: () => void
  onSeek?: (positionMs: number) => void
  onJump?: (pos: number) => void
  onOpenFullLyrics?: () => void
  onOpenArtist?: (artistName: string, artistUrl?: string | null) => void
  onOpenQueue?: () => void
  onClose: () => void
}) {
  const track = state?.active ? state.current : null
  const artwork = safeImageUrl(track?.artworkUrl)
  const accentRgb = useArtworkColor(artwork)

  const ownLyrics = useLyrics(externalLyrics !== undefined ? null : guildId, state)
  const lyrics = externalLyrics !== undefined ? externalLyrics : ownLyrics.lyrics
  const lyricsLoading = externalLyricsLoading !== undefined ? externalLyricsLoading : ownLyrics.loading

  const getLiveElapsed = useSmoothElapsedReader(state)
  const trackSyncKey = track ? `${track.title}::${track.author}` : null
  const { offsetMs } = useLyricSyncOffset(trackSyncKey)
  const [activeLineIndex, setActiveLineIndex] = useState(-1)
  const [lyricsExpanded, setLyricsExpanded] = useState(false)
  const [userScrolling, setUserScrolling] = useState(false)
  const [railScrolled, setRailScrolled] = useState(false)
  const [canvasMotion, setCanvasMotion] = useState(true)

  const railRef = useRef<HTMLElement | null>(null)
  const scrollBoxRef = useRef<HTMLDivElement | null>(null)
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([])
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isSynced = lyrics?.status === 'ready' && lyrics.mode === 'synced' && Boolean(lyrics.lines?.length)
  const totalLength = track?.length || 0
  const lineTimings = useMemo(() => {
    if (!isSynced || !lyrics?.lines?.length) return []
    return lyrics.lines.map((_, i) => computeLineTiming(lyrics.lines!, i, totalLength))
  }, [isSynced, lyrics?.lines, totalLength])

  useEffect(() => {
    const lines = isSynced ? lyrics?.lines || [] : []
    if (!lines.length) {
      setActiveLineIndex(-1)
      return
    }
    const syncCheck = () => {
      const idx = findActiveLyricIndex(lines, getLiveElapsed() + offsetMs)
      setActiveLineIndex((prev) => (prev === idx ? prev : idx))
    }
    syncCheck()
    if (!state?.active || state.paused || !state.clockRunning || track?.isStream) return
    let rafId = 0
    const loop = () => {
      syncCheck()
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [
    isSynced,
    lyrics?.lines,
    offsetMs,
    getLiveElapsed,
    state?.active,
    state?.paused,
    state?.clockRunning,
    state?.revision,
    track?.isStream,
  ])

  const centerLine = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      const box = scrollBoxRef.current
      if (!box || activeLineIndex < 0) return
      const el = lineRefs.current[activeLineIndex]
      if (!el) return
      const targetTop = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2
      box.scrollTo({ top: Math.max(0, targetTop), behavior })
    },
    [activeLineIndex]
  )

  useEffect(() => {
    if (!userScrolling && activeLineIndex >= 0) {
      centerLine('smooth')
    }
  }, [activeLineIndex, userScrolling, centerLine])

  useEffect(() => {
    setUserScrolling(false)
    if (scrollBoxRef.current) scrollBoxRef.current.scrollTo({ top: 0, behavior: 'auto' })
  }, [state?.playbackId, track?.title])

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    }
  }, [])

  const onManualScroll = () => {
    setUserScrolling(true)
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    resumeTimerRef.current = setTimeout(() => setUserScrolling(false), 4000)
  }

  const plainLines = useMemo(() => {
    if (lyrics?.status !== 'ready' || lyrics.mode === 'synced') return []
    return (lyrics.text || '').split('\n').filter(Boolean)
  }, [lyrics])

  return (
    <aside
      ref={railRef}
      onScroll={(e) => setRailScrolled(e.currentTarget.scrollTop > 160)}
      style={{
        backgroundImage: track
          ? `linear-gradient(180deg, rgba(${accentRgb}, 0.28) 0%, rgba(${accentRgb}, 0.11) 42%, #101014 100%)`
          : undefined,
      }}
      className="relative flex h-full w-full flex-col overflow-y-auto border-l border-white/10 bg-[#101014] transition-[background-image] duration-700 lg:w-[320px] xl:w-[360px]"
    >
      {artwork ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-80 overflow-hidden">
          <img
            src={artwork}
            alt=""
            aria-hidden
            className="h-full w-full scale-150 object-cover opacity-20 blur-3xl saturate-150"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-[#101014]/80" />
        </div>
      ) : null}

      {/* Sticky mini-header (Kennyy media-rail-mini) */}
      <div
        style={{
          backgroundColor: railScrolled ? `rgba(16, 16, 20, 0.88)` : 'transparent',
        }}
        className={`sticky top-0 z-20 flex items-center justify-between gap-2 border-b px-4 py-2.5 backdrop-blur-xl transition-all duration-300 ${
          railScrolled ? 'border-white/10 shadow-lg' : 'border-transparent'
        }`}
      >
        {railScrolled && track ? (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="flex min-w-0 flex-1 items-center gap-2.5"
          >
            {artwork ? (
              <motion.img
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                src={artwork}
                alt={track.title}
                className="h-9 w-9 shrink-0 rounded-md object-cover shadow"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-zinc-800 text-zinc-500">
                <Disc3 className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">{track.title}</p>
              <p className="truncate text-[11px] text-zinc-400">{track.author}</p>
            </div>
          </motion.div>
        ) : (
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300/80">Ahora suena</h2>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel derecho"
          className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="relative z-10 flex flex-1 flex-col px-4 pb-4">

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
          {/* Immersive Canvas / Cover + Title */}
          <div>
            {artwork ? (
              <div
                style={{
                  boxShadow: `0 20px 50px -12px rgba(${accentRgb}, 0.35)`,
                }}
                className="group relative aspect-square w-full overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-white/15 transition-shadow duration-700"
              >
                {track.canvasUrl ? (
                  <video
                    src={track.canvasUrl}
                    poster={artwork}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={artwork}
                    alt={track.title}
                    className={`h-full w-full object-cover transition-transform duration-700 ${
                      canvasMotion && !state?.paused ? 'animate-ken-burns' : 'scale-100'
                    }`}
                  />
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <button
                  type="button"
                  onClick={() => setCanvasMotion((v) => !v)}
                  title={canvasMotion ? 'Desactivar efecto Canvas' : 'Activar efecto Canvas'}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-100 opacity-0 backdrop-blur-md transition hover:bg-black/85 group-hover:opacity-100"
                >
                  {canvasMotion && !state?.paused ? (
                    <span className="flex h-2.5 items-end gap-[2px]">
                      <span className="h-full w-[2px] origin-bottom animate-[obeyEqBar_0.8s_ease-in-out_infinite] rounded-full bg-rose-400" />
                      <span className="h-full w-[2px] origin-bottom animate-[obeyEqBar_0.6s_ease-in-out_0.15s_infinite] rounded-full bg-rose-400" />
                      <span className="h-full w-[2px] origin-bottom animate-[obeyEqBar_0.9s_ease-in-out_0.3s_infinite] rounded-full bg-rose-400" />
                    </span>
                  ) : (
                    <span className={`h-1.5 w-1.5 rounded-full ${canvasMotion ? 'bg-rose-400' : 'bg-zinc-500'}`} />
                  )}
                  Canvas
                </button>
              </div>
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-zinc-800/80 text-zinc-500">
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
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b0b0e] px-2.5 py-1 font-medium text-zinc-200">
                <PlatformIcon source={track.sourceName} className="h-3.5 w-3.5" />
                {formatSourceName(track.sourceName)}
              </span>
              {track.requester ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-zinc-300">
                  {safeImageUrl(track.requesterAvatar) ? (
                    <img
                      src={safeImageUrl(track.requesterAvatar)!}
                      alt={track.requester}
                      className="h-4 w-4 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <User2 className="h-3 w-3 text-zinc-400" />
                  )}
                  Pedido por <strong className="font-medium text-white">{track.requester}</strong>
                </span>
              ) : null}
            </div>
          </div>

          {/* Apple / Spotify Style Lyrics Card */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#1a1017] p-4 shadow-lg">
            {artwork ? (
              <img
                src={artwork}
                alt=""
                aria-hidden
                className="pointer-events-none absolute inset-0 h-full w-full scale-150 object-cover opacity-25 blur-2xl saturate-150"
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/75" />

            <div className="relative z-10">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-200">
                  <Mic2 className="h-3.5 w-3.5" />
                  {isSynced ? 'Letra en vivo' : 'Letra'}
                </span>
                <div className="flex items-center gap-1">
                  {isSynced && userScrolling ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
                        setUserScrolling(false)
                        centerLine('smooth')
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white transition hover:bg-white/25"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Sync
                    </button>
                  ) : null}
                  {lyrics?.status === 'ready' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenFullLyrics) onOpenFullLyrics()
                        else setLyricsExpanded((prev) => !prev)
                      }}
                      title={onOpenFullLyrics ? 'Abrir vista inmersiva de letras' : 'Expandir letra'}
                      aria-label={onOpenFullLyrics ? 'Abrir letras en pantalla completa' : 'Alternar letra'}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 transition hover:bg-white/20"
                    >
                      {onOpenFullLyrics ? (
                        <>
                          <Maximize2 className="h-3 w-3" />
                          <span>Ampliar</span>
                        </>
                      ) : lyricsExpanded ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : null}
                </div>
              </div>

              {lyricsLoading ? (
                <p className="py-6 text-center text-xs text-white/60">Buscando letra sincronizada…</p>
              ) : isSynced && lyrics?.lines ? (
                <div
                  ref={scrollBoxRef}
                  onWheel={onManualScroll}
                  onTouchStart={onManualScroll}
                  className={`${lyricsExpanded ? 'h-80' : 'h-60'} overflow-y-auto py-20 pr-1`}
                  style={{
                    maskImage:
                      'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
                  }}
                >
                  <div className="space-y-3">
                    {lyrics.lines.map((line, idx) => {
                      const active = idx === activeLineIndex
                      const past = activeLineIndex >= 0 && idx < activeLineIndex
                      if (!line.text.trim()) {
                        return (
                          <button
                            key={`${line.ms}-${idx}`}
                            ref={(el) => {
                              lineRefs.current[idx] = el
                            }}
                            type="button"
                            onClick={() => onSeek?.(line.ms)}
                            className={`flex items-center gap-1.5 py-1 text-left transition ${
                              active ? 'opacity-100' : 'opacity-30'
                            }`}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          </button>
                        )
                      }
                      return (
                        <button
                          key={`${line.ms}-${idx}`}
                          ref={(el) => {
                            lineRefs.current[idx] = el
                          }}
                          type="button"
                          onClick={() => onSeek?.(line.ms)}
                          title={onSeek ? `Ir a ${formatDuration(line.ms, false)}` : undefined}
                          className={`block w-full origin-left text-left transition-all duration-300 ${
                            onSeek ? 'cursor-pointer hover:text-white' : 'cursor-default'
                          } ${active ? 'scale-[1.03]' : ''}`}
                        >
                          <AnimatedLyricLine
                            line={line}
                            singDurationMs={lineTimings[idx]?.singDurationMs ?? 3200}
                            isActive={active}
                            isPast={past}
                            theme="apple"
                            getLiveElapsed={getLiveElapsed}
                            syncOffsetMs={offsetMs}
                            paused={Boolean(state?.paused)}
                            revision={state?.revision ?? 0}
                            className={
                              active
                                ? 'block text-[15px] font-extrabold leading-snug'
                                : 'block text-[13px] font-semibold leading-snug'
                            }
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : lyrics?.status === 'ready' && plainLines.length > 0 ? (
                <div
                  className={`${lyricsExpanded ? 'max-h-80' : 'max-h-56'} space-y-2 overflow-y-auto pr-1`}
                  style={{
                    maskImage:
                      'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
                  }}
                >
                  {plainLines.map((line, idx) => (
                    <p key={`plain-${idx}`} className="text-[13px] font-semibold leading-snug text-white/85">
                      {line}
                    </p>
                  ))}
                </div>
              ) : lyrics?.status === 'stream' ? (
                <p className="py-4 text-xs text-white/65">Las transmisiones en vivo no tienen letra disponible.</p>
              ) : (
                <p className="py-4 text-xs text-white/65">No encontramos letra para esta canción.</p>
              )}
            </div>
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
                <dd className="flex items-center gap-1.5 font-medium text-zinc-200">
                  {(() => {
                    const activeNode = state?.node?.nodes?.find((n) => n.id === state?.node?.currentId)
                    const label = activeNode?.label || state?.node?.name || state?.node?.currentId || state?.node?.id || 'Auto'
                    const ping = typeof activeNode?.ping === 'number' ? activeNode.ping : state?.node?.ping
                    const ver = activeNode?.version ? ` · v${activeNode.version}` : ''
                    return (
                      <>
                        <span>{`${label}${ver}`}</span>
                        {typeof ping === 'number' ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              ping <= 65
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : ping <= 140
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {ping}ms
                          </span>
                        ) : null}
                      </>
                    )
                  })()}
                </dd>
              </div>
            </dl>
          </div>

          {/* About the artist card (Kennyy style) */}
          {track.author ? (
            <div className="rounded-xl border border-white/10 bg-[#16161b] p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Sobre el artista
                </h4>
                {onOpenArtist ? (
                  <button
                    type="button"
                    onClick={() => onOpenArtist(track.author, track.artistUrl)}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-rose-500/50 hover:bg-rose-500/15"
                  >
                    Ver perfil
                  </button>
                ) : null}
              </div>
              <div className="mt-3 flex items-center gap-3">
                {artwork ? (
                  <img
                    src={artwork}
                    alt={track.author}
                    className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-white/10"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-500">
                    <User2 className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{track.author}</p>
                  <p className="text-xs text-zinc-400">
                    {formatSourceName(track.sourceName)}
                    {track.albumName ? ` · ${track.albumName}` : ''}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Up Next peek drawer */}
          {(() => {
            const upNext = (state?.queue || []).filter((t) => (t.pos ?? 0) > 0).slice(0, 4)
            if (upNext.length === 0) return null
            return (
              <div className="rounded-xl border border-white/10 bg-[#16161b] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <ListMusic className="h-3.5 w-3.5 text-rose-400" />
                    A continuación
                  </h4>
                  {onOpenQueue ? (
                    <button
                      type="button"
                      onClick={onOpenQueue}
                      className="text-[11px] font-semibold text-zinc-400 transition hover:text-white"
                    >
                      Abrir cola
                    </button>
                  ) : (
                    <span className="text-[11px] tabular-nums text-zinc-500">{upNext.length}</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {upNext.map((nextTrack, idx) => {
                    const pos = nextTrack.pos || idx + 1
                    const nextArt = safeImageUrl(nextTrack.artworkUrl)
                    return (
                      <button
                        key={`${nextTrack.uri || nextTrack.title}-${pos}`}
                        type="button"
                        onClick={() => onJump?.(pos)}
                        className="group flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-white/5"
                      >
                        {nextArt ? (
                          <img src={nextArt} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-zinc-800 text-zinc-500">
                            <Disc3 className="h-3.5 w-3.5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
                            {nextTrack.title}
                          </p>
                          <p className="truncate text-[11px] text-zinc-500">{nextTrack.author}</p>
                        </div>
                        <span className="shrink-0 text-[11px] tabular-nums text-zinc-500 group-hover:hidden">
                          {formatDuration(nextTrack.length, nextTrack.isStream)}
                        </span>
                        <Play className="hidden h-3.5 w-3.5 shrink-0 fill-current text-rose-400 group-hover:block" />
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })()}
        </div>
      )}
      </div>
    </aside>
  )
}
