'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Disc3,
  Heart,
  Loader2,
  Mic2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react'
import { formatDuration, formatSourceName, safeImageUrl } from '../../lib/api'
import type { LyricsResponse, PlayerState } from '../../lib/types'
import {
  computeLineTiming,
  DEFAULT_SYNC_LEAD_MS,
  findActiveLyricIndex,
} from '../../lib/use-lyrics'
import { useSmoothElapsedReader, type PlayerActionName } from '../../lib/use-music'
import { AnimatedLyricLine } from './AnimatedLyricLine'

function InstrumentalDots({ active, compact = false }: { active: boolean; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {[0, 1, 2].map((dot) => (
        <motion.span
          key={dot}
          animate={
            active
              ? { opacity: [0.28, 1, 0.28], scale: [0.85, 1.22, 0.85] }
              : { opacity: 0.45, scale: 1 }
          }
          transition={active ? { duration: 1.35, repeat: Infinity, delay: dot * 0.22 } : undefined}
          className={`${compact ? 'h-2 w-2' : 'h-2.5 w-2.5'} rounded-full bg-white`}
        />
      ))}
    </span>
  )
}

export function LyricsModal({
  state,
  elapsed,
  pending,
  isLiked,
  lyrics,
  lyricsLoading,
  onToggleLike,
  onAction,
  onClose,
}: {
  state: PlayerState | null
  elapsed: number
  pending: boolean
  isLiked: boolean
  lyrics: LyricsResponse | null
  lyricsLoading: boolean
  onToggleLike: () => void
  onAction: (action: PlayerActionName, value?: unknown) => Promise<unknown>
  onClose: () => void
}) {
  const track = state?.active ? state.current : null
  const artwork = safeImageUrl(track?.artworkUrl)
  const getLiveElapsed = useSmoothElapsedReader(state)

  const [activeIndex, setActiveIndex] = useState(-1)
  const [inTrailingBreak, setInTrailingBreak] = useState(false)
  const [userScrolling, setUserScrolling] = useState(false)

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([])
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isSynced = lyrics?.status === 'ready' && lyrics.mode === 'synced' && Boolean(lyrics.lines?.length)
  const total = track?.length || 0

  const lineTimings = useMemo(() => {
    if (!isSynced || !lyrics?.lines?.length) return []
    return lyrics.lines.map((_, i) => computeLineTiming(lyrics.lines!, i, total))
  }, [isSynced, lyrics?.lines, total])

  // High-precision rAF tracker that updates React state ONLY when the active line or break state changes.
  useEffect(() => {
    const lines = isSynced ? lyrics?.lines || [] : []
    if (!lines.length) {
      setActiveIndex(-1)
      setInTrailingBreak(false)
      return
    }

    const syncCheck = () => {
      const t = getLiveElapsed() + DEFAULT_SYNC_LEAD_MS
      const idx = findActiveLyricIndex(lines, t)
      setActiveIndex((prev) => (prev === idx ? prev : idx))

      if (idx >= 0 && lineTimings[idx]?.hasTrailingBreak) {
        const endVocal = lineTimings[idx].startMs + lineTimings[idx].singDurationMs
        const nextBreak = t >= endVocal && t < lineTimings[idx].nextMs
        setInTrailingBreak((prev) => (prev === nextBreak ? prev : nextBreak))
      } else {
        setInTrailingBreak((prev) => (prev ? false : prev))
      }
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
    lineTimings,
    getLiveElapsed,
    state?.active,
    state?.paused,
    state?.clockRunning,
    state?.revision,
    track?.isStream,
  ])

  const centerActiveLine = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      const container = scrollContainerRef.current
      if (!container || activeIndex < 0) return
      const target = lineRefs.current[activeIndex]
      if (!target) return
      const targetTop = target.offsetTop - container.clientHeight * 0.4 + target.clientHeight / 2
      container.scrollTo({ top: Math.max(0, targetTop), behavior })
    },
    [activeIndex]
  )

  useEffect(() => {
    if (!userScrolling && activeIndex >= 0) {
      centerActiveLine('smooth')
    }
  }, [activeIndex, userScrolling, centerActiveLine])

  useEffect(() => {
    setUserScrolling(false)
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [state?.playbackId, track?.title])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    }
  }, [onClose])

  const markManualScroll = () => {
    setUserScrolling(true)
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    resumeTimerRef.current = setTimeout(() => {
      setUserScrolling(false)
    }, 4500)
  }

  const resyncScroll = () => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
    setUserScrolling(false)
    centerActiveLine('smooth')
  }

  const plainLines = useMemo(() => {
    if (lyrics?.status !== 'ready' || lyrics.mode === 'synced') return []
    return (lyrics.text || '').split('\n').map((l) => l.trimEnd())
  }, [lyrics])

  const firstLineMs = isSynced ? lyrics?.lines?.[0]?.ms ?? 0 : 0
  const showIntroDots =
    isSynced && activeIndex === -1 && elapsed + DEFAULT_SYNC_LEAD_MS < firstLineMs && firstLineMs > 2200

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#07070a]"
    >
      {/* Dynamic ambient artwork background */}
      {artwork ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.img
            src={artwork}
            alt=""
            animate={{ scale: [1.28, 1.38, 1.28], rotate: [0, 3, 0] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            className="h-full w-full object-cover opacity-40 blur-[95px] saturate-[1.8]"
          />
          <motion.img
            src={artwork}
            alt=""
            animate={{ scale: [1.35, 1.22, 1.35], x: ['-4%', '5%', '-4%'], y: ['4%', '-5%', '4%'] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-screen blur-[115px] saturate-200"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-[#07070a]/65 to-black/85" />
        </div>
      ) : null}

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-rose-300 backdrop-blur-md">
            <Mic2 className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-bold tracking-wide text-white">
              {isSynced ? 'Letra Sincronizada' : 'Letra'}
            </div>
            <div className="text-[11px] text-white/60">
              {isSynced ? 'Haz clic en cualquier frase para saltar ahí' : 'Vista inmersiva'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar letras"
          className="rounded-full border border-white/15 bg-black/35 p-2 text-white/80 backdrop-blur-md transition hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {/* Main Content */}
      <div className="relative z-10 mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-5 py-6 lg:grid-cols-[340px_1fr] lg:gap-12 lg:px-10 lg:py-8">
        {/* Left Player Column */}
        <div className="flex flex-row items-center gap-4 lg:flex-col lg:items-stretch lg:justify-center">
          {artwork ? (
            <motion.img
              key={artwork}
              initial={{ opacity: 0.5, scale: 0.96 }}
              animate={{ opacity: 1, scale: state?.paused ? 0.96 : 1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              src={artwork}
              alt={track?.title || 'Portada'}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-[0_24px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/15 lg:aspect-square lg:h-auto lg:w-full"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white/40 lg:aspect-square lg:h-auto lg:w-full">
              <Disc3 className="h-8 w-8 lg:h-16 lg:w-16" />
            </div>
          )}

          <div className="min-w-0 flex-1 lg:flex-initial">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold text-white lg:text-2xl">
                  {track?.title || 'Sin canción activa'}
                </h2>
                <p className="truncate text-xs text-white/70 lg:mt-0.5 lg:text-sm">
                  {track?.author || 'OBEY Music'}
                </p>
              </div>
              {track ? (
                <button
                  type="button"
                  onClick={onToggleLike}
                  aria-label={isLiked ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                  className={`shrink-0 rounded-full p-2 transition ${
                    isLiked ? 'text-rose-400' : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} />
                </button>
              ) : null}
            </div>

            {track ? (
              <div className="mt-2 hidden items-center gap-2 text-xs text-white/65 lg:flex">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium text-white/85">
                  <Radio className="h-3 w-3 text-rose-300" />
                  {formatSourceName(track.sourceName)}
                </span>
              </div>
            ) : null}

            {/* Progress & Controls */}
            {track ? (
              <div className="mt-4 hidden space-y-3 lg:block">
                <div className="space-y-1">
                  <input
                    type="range"
                    min={0}
                    max={total || 100}
                    value={Math.min(elapsed, total || 100)}
                    disabled={pending || track.isStream || !track.isSeekable}
                    onChange={(e) => void onAction('seek', Number(e.target.value))}
                    aria-label="Posición de la canción"
                    className="obey-range h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20"
                  />
                  <div className="flex justify-between text-[11px] tabular-nums text-white/55">
                    <span>{formatDuration(elapsed, false)}</span>
                    <span>{formatDuration(total, track.isStream)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-5">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void onAction('previous')}
                    aria-label="Anterior"
                    className="rounded-full p-2 text-white/75 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                  >
                    <SkipBack className="h-5 w-5 fill-current" />
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void onAction('pause')}
                    aria-label={state?.paused ? 'Reanudar' : 'Pausar'}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-40"
                  >
                    {state?.paused ? (
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    ) : (
                      <Pause className="h-5 w-5 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void onAction('skip')}
                    aria-label="Siguiente"
                    className="rounded-full p-2 text-white/75 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                  >
                    <SkipForward className="h-5 w-5 fill-current" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Lyrics Canvas */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          {lyricsLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-white/65">
              <Loader2 className="h-7 w-7 animate-spin text-rose-400" />
              Buscando letra sincronizada…
            </div>
          ) : !track ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-white/60">
              Reproduce una canción para ver su letra aquí en vivo.
            </div>
          ) : isSynced && lyrics?.lines ? (
            <>
              <div
                ref={scrollContainerRef}
                onWheel={markManualScroll}
                onTouchStart={markManualScroll}
                className="relative flex-1 overflow-y-auto px-2 py-[30vh] sm:px-6"
                style={{
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)',
                }}
              >
                {showIntroDots ? (
                  <div className="mb-8 pl-3">
                    <InstrumentalDots active />
                  </div>
                ) : null}

                <div className="space-y-6 sm:space-y-7">
                  {lyrics.lines.map((line, idx) => {
                    const isActive = idx === activeIndex
                    const isPast = activeIndex >= 0 && idx < activeIndex
                    const distance = activeIndex >= 0 ? Math.abs(idx - activeIndex) : idx
                    const timing = lineTimings[idx]
                    const singDurationMs = timing?.singDurationMs ?? 3500
                    const isInstrumentalBreak = !line.text.trim()

                    if (isInstrumentalBreak) {
                      return (
                        <button
                          key={`${line.ms}-${idx}`}
                          ref={(el) => {
                            lineRefs.current[idx] = el
                          }}
                          type="button"
                          onClick={() => void onAction('seek', line.ms)}
                          className={`group flex items-center rounded-xl px-3 py-2 text-left transition ${
                            isActive ? 'opacity-100' : 'opacity-30 hover:opacity-75'
                          }`}
                        >
                          <InstrumentalDots active={isActive} />
                        </button>
                      )
                    }

                    const inactiveBlur = isPast
                      ? 'blur-[0.6px] hover:blur-0'
                      : distance >= 5
                        ? 'blur-[1.6px] hover:blur-0'
                        : distance >= 3
                          ? 'blur-[0.85px] hover:blur-0'
                          : ''

                    return (
                      <div key={`${line.ms}-${idx}`}>
                        <button
                          ref={(el) => {
                            lineRefs.current[idx] = el
                          }}
                          type="button"
                          disabled={!track.isSeekable}
                          onClick={() => void onAction('seek', line.ms)}
                          className={`group relative block w-full origin-left rounded-2xl px-3 py-1 text-left transition-[transform,filter,opacity,background-color] duration-500 ease-out ${
                            isActive ? 'scale-[1.03]' : `${inactiveBlur} hover:opacity-100`
                          } ${track.isSeekable ? 'cursor-pointer hover:bg-white/[0.04]' : 'cursor-default'}`}
                        >
                          <div className="flex items-baseline justify-between gap-4">
                            <AnimatedLyricLine
                              line={line}
                              singDurationMs={singDurationMs}
                              isActive={isActive}
                              isPast={isPast}
                              theme="apple"
                              getLiveElapsed={getLiveElapsed}
                              syncOffsetMs={DEFAULT_SYNC_LEAD_MS}
                              paused={Boolean(state?.paused)}
                              revision={state?.revision ?? 0}
                              className="block text-[26px] font-extrabold leading-[1.24] tracking-[-0.02em] sm:text-[32px] xl:text-[38px]"
                            />
                            <span className="shrink-0 font-mono text-[11px] text-white/40 opacity-0 transition group-hover:opacity-100">
                              {formatDuration(line.ms, false)}
                            </span>
                          </div>
                        </button>

                        {isActive && inTrailingBreak && timing?.hasTrailingBreak ? (
                          <div className="mt-4 pl-3">
                            <InstrumentalDots active />
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </div>

              {userScrolling && activeIndex >= 0 ? (
                <div className="pointer-events-none absolute bottom-6 left-1/2 z-20 -translate-x-1/2">
                  <button
                    type="button"
                    onClick={resyncScroll}
                    className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/75 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition hover:bg-white hover:text-black"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Volver a la línea actual
                  </button>
                </div>
              ) : null}
            </>
          ) : lyrics?.status === 'ready' && plainLines.length > 0 ? (
            <div
              className="flex-1 overflow-y-auto px-2 py-8 sm:px-6"
              style={{
                maskImage: 'linear-gradient(to bottom, transparent 0%, black 8%, black 92%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 8%, black 92%, transparent 100%)',
              }}
            >
              <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/75">
                <Sparkles className="h-3 w-3 text-rose-300" />
                Letra completa (sin marcas de tiempo para esta versión)
              </div>
              <div className="space-y-3.5">
                {plainLines.map((text, idx) =>
                  text ? (
                    <p
                      key={`plain-${idx}`}
                      className="text-xl font-bold leading-snug text-white/90 sm:text-2xl"
                    >
                      {text}
                    </p>
                  ) : (
                    <div key={`gap-${idx}`} className="h-3" />
                  )
                )}
              </div>
            </div>
          ) : lyrics?.status === 'stream' ? (
            <div className="flex flex-1 items-center justify-center text-center text-sm text-white/65">
              Las transmisiones en vivo no tienen letra disponible.
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-center text-sm text-white/65">
              No encontramos letra para esta canción.
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
