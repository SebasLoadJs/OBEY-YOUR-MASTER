'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { request } from './api'
import type { LyricLine, LyricsResponse, PlayerState } from './types'

export const DEFAULT_SYNC_LEAD_MS = 140

export function useLyrics(guildId: string | null, state: PlayerState | null) {
  const track = state?.active ? state.current : null
  const [lyrics, setLyrics] = useState<LyricsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const activeKeyRef = useRef<string | null>(null)
  const completedKeyRef = useRef<string | null>(null)

  const fetchKey =
    guildId && track
      ? `${guildId}:${state?.playbackId || ''}:${track.title}:${track.author}`
      : null

  useEffect(() => {
    setRetryCount(0)
    if (!fetchKey) {
      setLyrics(null)
      setLoading(false)
      activeKeyRef.current = null
      completedKeyRef.current = null
    }
  }, [fetchKey])

  useEffect(() => {
    if (!guildId || !fetchKey) return
    const attemptKey = `${fetchKey}#${retryCount}`
    if (completedKeyRef.current === attemptKey || activeKeyRef.current === attemptKey) return

    activeKeyRef.current = attemptKey
    let cancelled = false
    setLoading(true)

    request<{ success: boolean; data?: LyricsResponse } | LyricsResponse>(`/api/music/lyrics/${guildId}`)
      .then((res) => {
        if (cancelled) return
        completedKeyRef.current = attemptKey
        const payload = res && 'data' in res && res.data ? res.data : (res as LyricsResponse)
        setLyrics(payload)
      })
      .catch(() => {
        if (cancelled) return
        completedKeyRef.current = attemptKey
        setLyrics({ status: 'unavailable' })
      })
      .finally(() => {
        if (activeKeyRef.current === attemptKey) activeKeyRef.current = null
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      if (activeKeyRef.current === attemptKey) activeKeyRef.current = null
    }
  }, [guildId, fetchKey, retryCount])

  useEffect(() => {
    if (
      !fetchKey ||
      loading ||
      retryCount >= 2 ||
      state?.status !== 'playing' ||
      (lyrics?.status !== 'unavailable' && lyrics?.status !== 'track_changed')
    ) {
      return
    }
    const timer = setTimeout(() => {
      setRetryCount((prev) => prev + 1)
    }, 1200)
    return () => clearTimeout(timer)
  }, [fetchKey, loading, retryCount, state?.status, lyrics?.status])

  return { lyrics, loading }
}

export function findActiveLyricIndex(lines: LyricLine[], adjustedElapsed: number): number {
  if (!lines.length || adjustedElapsed < lines[0].ms) return -1
  let lo = 0
  let hi = lines.length - 1
  let idx = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].ms <= adjustedElapsed) {
      idx = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return idx
}

export function useActiveLyricIndex(
  lyrics: LyricsResponse | null,
  elapsed: number,
  offsetMs: number = DEFAULT_SYNC_LEAD_MS
): number {
  return useMemo(() => {
    if (lyrics?.status !== 'ready' || lyrics.mode !== 'synced' || !lyrics.lines?.length) return -1
    return findActiveLyricIndex(lyrics.lines, elapsed + offsetMs)
  }, [lyrics, elapsed, offsetMs])
}

export type LineTiming = {
  startMs: number
  singDurationMs: number
  nextMs: number
  hasTrailingBreak: boolean
}

/**
 * Estimates the realistic singing window of a lyric line so long instrumental gaps
 * after short lines don't stall the Apple Music highlight sweep mid-sentence.
 */
export function computeLineTiming(lines: LyricLine[], index: number, totalLength: number): LineTiming {
  const line = lines[index]
  const startMs = line.ms
  const nextLineMs = lines[index + 1]?.ms
  const fallbackEnd = totalLength > startMs ? totalLength : startMs + 4500
  const nextMs = typeof nextLineMs === 'number' && nextLineMs > startMs ? nextLineMs : fallbackEnd
  const gap = Math.max(700, nextMs - startMs)

  if (typeof line.duration === 'number' && line.duration > 200) {
    const clamped = Math.min(gap, Math.max(450, line.duration))
    return {
      startMs,
      singDurationMs: clamped,
      nextMs,
      hasTrailingBreak: gap - clamped >= 2600 && Boolean(lines[index + 1]?.text.trim()),
    }
  }

  if (line.words?.length) {
    const lastWord = line.words[line.words.length - 1]
    const lastWordEnd = lastWord.ms + (lastWord.duration || 420)
    const span = Math.min(gap, Math.max(550, lastWordEnd - startMs))
    return {
      startMs,
      singDurationMs: span,
      nextMs,
      hasTrailingBreak: gap - span >= 2600 && Boolean(lines[index + 1]?.text.trim()),
    }
  }

  const trimmed = line.text.trim()
  if (!trimmed) {
    return { startMs, singDurationMs: gap, nextMs, hasTrailingBreak: false }
  }

  const charCount = trimmed.length
  const wordCount = trimmed.split(/\s+/).length
  const estimated = Math.max(1050, Math.min(9000, charCount * 76 + wordCount * 115 + 320))
  const singDurationMs = gap > estimated + 1800 ? estimated : Math.max(750, gap - 60)

  return {
    startMs,
    singDurationMs,
    nextMs,
    hasTrailingBreak: gap - singDurationMs >= 2600 && Boolean(lines[index + 1]?.text.trim()),
  }
}

export type WordToken = {
  id: number
  text: string
  isSpace: boolean
  startMs: number
  endMs: number
  isBackingVocal: boolean
}

function tokenWeight(word: string): number {
  const clean = word.replace(/[^\p{L}\p{N}]/gu, '')
  const punctBonus = /[,.!?…;:]$/.test(word) ? 1.6 : 0
  return Math.max(1.2, clean.length + punctBonus + 0.5)
}

function normalizeWordLookup(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

/**
 * Produces sequential word windows (`[startMs, endMs]`) for smooth letter-by-letter
 * horizontal illumination across wrapped lines, honoring exact word timestamps when present.
 */
export function buildWordTokens(line: LyricLine, singDurationMs: number): WordToken[] {
  const parts = line.text.split(/(\s+)/)
  const nonEmptyWordIndices: number[] = []
  parts.forEach((part, idx) => {
    if (part && !/^\s+$/.test(part)) nonEmptyWordIndices.push(idx)
  })

  if (!nonEmptyWordIndices.length) return []

  const exactWords = line.words?.filter((w) => w.text.trim()) || []
  const timedMap = new Map<number, { startMs: number; endMs: number }>()

  if (exactWords.length > 0) {
    if (exactWords.length === nonEmptyWordIndices.length) {
      nonEmptyWordIndices.forEach((partIdx, i) => {
        const w = exactWords[i]
        const nextW = exactWords[i + 1]
        const end =
          w.duration && w.duration > 60
            ? w.ms + w.duration
            : nextW && nextW.ms > w.ms
              ? nextW.ms
              : Math.max(w.ms + 360, line.ms + singDurationMs)
        timedMap.set(partIdx, { startMs: w.ms, endMs: Math.max(w.ms + 140, end) })
      })
    } else {
      let cursor = 0
      for (const partIdx of nonEmptyWordIndices) {
        const targetNorm = normalizeWordLookup(parts[partIdx])
        while (cursor < exactWords.length) {
          const w = exactWords[cursor]
          const wNorm = normalizeWordLookup(w.text)
          cursor++
          if (!targetNorm || !wNorm || wNorm.includes(targetNorm) || targetNorm.includes(wNorm)) {
            const nextW = exactWords[cursor]
            const end =
              w.duration && w.duration > 60
                ? w.ms + w.duration
                : nextW && nextW.ms > w.ms
                  ? nextW.ms
                  : Math.max(w.ms + 360, line.ms + singDurationMs)
            timedMap.set(partIdx, { startMs: w.ms, endMs: Math.max(w.ms + 140, end) })
            break
          }
        }
      }
    }
  }

  const totalWeight = nonEmptyWordIndices.reduce((acc, idx) => acc + tokenWeight(parts[idx]), 0)
  let accWeight = 0
  let inParens = false

  return parts
    .filter((part) => part.length > 0)
    .map((part, idx) => {
      const isSpace = /^\s+$/.test(part)
      if (isSpace) {
        return {
          id: idx,
          text: part,
          isSpace: true,
          startMs: line.ms,
          endMs: line.ms,
          isBackingVocal: inParens,
        }
      }

      const startsParen = part.startsWith('(')
      const endsParen = part.endsWith(')')
      const isBackingVocal = startsParen || inParens
      if (startsParen && !endsParen) inParens = true
      else if (endsParen) inParens = false

      const exact = timedMap.get(idx)
      const w = tokenWeight(part)
      const weightRatioStart = accWeight / totalWeight
      accWeight += w
      const weightRatioEnd = accWeight / totalWeight

      const startMs = exact ? exact.startMs : line.ms + singDurationMs * weightRatioStart
      const endMs = exact ? exact.endMs : line.ms + singDurationMs * weightRatioEnd

      return {
        id: idx,
        text: part,
        isSpace: false,
        startMs,
        endMs: Math.max(startMs + 90, endMs),
        isBackingVocal,
      }
    })
}

export function useLyricSyncOffset(trackKey: string | null) {
  const storageKey = trackKey ? `obey:lyrics-sync:${trackKey}` : null
  const [offsetMs, setOffsetMs] = useState<number>(DEFAULT_SYNC_LEAD_MS)

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') {
      setOffsetMs(DEFAULT_SYNC_LEAD_MS)
      return
    }
    try {
      const raw = window.localStorage.getItem(storageKey)
      if (raw !== null) {
        const parsed = Number(raw)
        if (Number.isFinite(parsed)) {
          setOffsetMs(Math.max(-2500, Math.min(2500, Math.round(parsed))))
          return
        }
      }
    } catch {
      // ignore storage errors
    }
    setOffsetMs(DEFAULT_SYNC_LEAD_MS)
  }, [storageKey])

  const persist = useCallback(
    (next: number) => {
      const clamped = Math.max(-2500, Math.min(2500, Math.round(next)))
      setOffsetMs(clamped)
      if (!storageKey || typeof window === 'undefined') return
      try {
        if (clamped === DEFAULT_SYNC_LEAD_MS) window.localStorage.removeItem(storageKey)
        else window.localStorage.setItem(storageKey, String(clamped))
      } catch {
        // ignore storage errors
      }
    },
    [storageKey]
  )

  const nudge = useCallback(
    (deltaMs: number) => {
      persist(offsetMs + deltaMs)
    },
    [offsetMs, persist]
  )

  const reset = useCallback(() => {
    persist(DEFAULT_SYNC_LEAD_MS)
  }, [persist])

  return { offsetMs, nudge, reset }
}
