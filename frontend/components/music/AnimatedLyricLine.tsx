'use client'

import { Fragment, useEffect, useMemo, useRef } from 'react'
import type { LyricLine } from '../../lib/types'
import { buildWordTokens } from '../../lib/use-lyrics'

export function AnimatedLyricLine({
  line,
  singDurationMs,
  isActive,
  isPast,
  theme,
  getLiveElapsed,
  syncOffsetMs,
  paused = false,
  revision = 0,
  className = '',
}: {
  line: LyricLine
  singDurationMs: number
  isActive: boolean
  isPast: boolean
  theme: 'apple' | 'spotify'
  getLiveElapsed: () => number
  syncOffsetMs: number
  paused?: boolean
  revision?: number
  className?: string
}) {
  const tokens = useMemo(() => buildWordTokens(line, singDurationMs), [line, singDurationMs])
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([])

  useEffect(() => {
    if (theme !== 'apple' || !isActive) return

    const paintFrame = () => {
      const t = getLiveElapsed() + syncOffsetMs
      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i]
        if (tok.isSpace) continue
        const el = wordRefs.current[i]
        if (!el) continue
        const span = Math.max(80, tok.endMs - tok.startMs)
        const rawP = (t - tok.startMs) / span
        const p = rawP <= 0 ? 0 : rawP >= 1 ? 1 : rawP

        // Map [0..1] -> [-14%..110%] so feathered edges stay pure dim at 0 and pure white at 1.
        const fillPct = -14 + p * 124
        el.style.setProperty('--wp', `${fillPct.toFixed(2)}%`)

        if (p <= 0) {
          el.style.setProperty('--wl', '0px')
          el.style.setProperty('--wg', '0')
        } else if (p < 1) {
          const bell = Math.sin(p * Math.PI)
          el.style.setProperty('--wl', `${(-bell * 1.5).toFixed(2)}px`)
          el.style.setProperty('--wg', `${(0.16 + bell * 0.28).toFixed(2)}`)
        } else {
          el.style.setProperty('--wl', '-0.5px')
          el.style.setProperty('--wg', '0.18')
        }
      }
    }

    paintFrame()
    if (paused) return

    let rafId = 0
    const loop = () => {
      paintFrame()
      rafId = requestAnimationFrame(loop)
    }
    rafId = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafId)
  }, [theme, isActive, paused, revision, tokens, getLiveElapsed, syncOffsetMs])

  if (theme !== 'apple' || !isActive) {
    return (
      <span
        className={`${className} ${
          theme === 'apple'
            ? isPast
              ? 'text-white/28'
              : 'text-white/44'
            : isActive
              ? 'text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.28)]'
              : isPast
                ? 'text-white/45'
                : 'text-white/38 group-hover:text-white/75'
        }`}
      >
        {tokens.map((tok) =>
          tok.isSpace ? (
            <Fragment key={tok.id}>{tok.text}</Fragment>
          ) : (
            <span
              key={tok.id}
              className={tok.isBackingVocal ? 'text-[0.86em] font-semibold opacity-80' : undefined}
            >
              {tok.text}
            </span>
          )
        )}
      </span>
    )
  }

  return (
    <span className={className}>
      {tokens.map((tok, idx) =>
        tok.isSpace ? (
          <Fragment key={tok.id}>{tok.text}</Fragment>
        ) : (
          <span
            key={tok.id}
            ref={(el) => {
              wordRefs.current[idx] = el
            }}
            className={`inline-block transition-none ${
              tok.isBackingVocal ? 'text-[0.86em] font-semibold opacity-90' : ''
            }`}
            style={{
              backgroundImage:
                'linear-gradient(90deg, rgba(255,255,255,1) 0%, rgba(255,255,255,1) calc(var(--wp, -14%) - 6%), rgba(255,255,255,0.34) calc(var(--wp, -14%) + 12%), rgba(255,255,255,0.34) 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              color: 'transparent',
              transform: 'translate3d(0, var(--wl, 0px), 0)',
              filter: 'drop-shadow(0 0 12px rgba(255, 255, 255, var(--wg, 0)))',
              willChange: 'transform, filter',
            }}
          >
            {tok.text}
          </span>
        )
      )}
    </span>
  )
}
