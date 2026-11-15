'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { ApiError, request } from './api'
import type { PlayerState } from './types'

export type MusicConnection = 'loading' | 'ready' | 'live' | 'offline' | 'denied'

export type PlayerActionName =
  | 'pause'
  | 'skip'
  | 'previous'
  | 'stop'
  | 'shuffle'
  | 'autoplay'
  | 'loop'
  | 'volume'
  | 'clearqueue'
  | 'filter'
  | 'remove'
  | 'jump'
  | 'move'
  | 'seek'

type PlayerTickPayload = PlayerState & {
  tick?: boolean
  elapsed?: number
  length?: number
}

function isStaleSnapshot(prev: PlayerState | null, next: PlayerState): boolean {
  if (!prev) return false
  if (
    prev.sessionId &&
    next.sessionId &&
    prev.sessionId === next.sessionId &&
    typeof prev.revision === 'number' &&
    typeof next.revision === 'number'
  ) {
    return next.revision < prev.revision
  }
  return false
}

export function useMusic(guildId: string | null, csrfToken: string) {
  const [state, setState] = useState<PlayerState | null>(null)
  const [connection, setConnection] = useState<MusicConnection>('loading')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const guildRef = useRef<string | null>(guildId)
  const stateRef = useRef<PlayerState | null>(null)
  const actionGuardRef = useRef<{ sessionId?: string; baseRevision: number; until: number } | null>(null)
  const refreshInFlightRef = useRef<Map<string, Promise<PlayerState | null>>>(new Map())
  guildRef.current = guildId
  stateRef.current = state

  const applyState = useCallback((snapshot: PlayerState | null | undefined, targetGuildId?: string | null) => {
    if (!snapshot) return
    const expectedGuildId = targetGuildId ?? guildRef.current
    if (!expectedGuildId || guildRef.current !== expectedGuildId) return
    if (snapshot.guildId && snapshot.guildId !== expectedGuildId) return

    const guard = actionGuardRef.current
    if (
      guard &&
      Date.now() < guard.until &&
      snapshot.sessionId &&
      snapshot.sessionId === guard.sessionId &&
      typeof snapshot.revision === 'number' &&
      snapshot.revision <= guard.baseRevision
    ) {
      return
    }
    if (
      guard &&
      snapshot.sessionId &&
      (snapshot.sessionId !== guard.sessionId || (typeof snapshot.revision === 'number' && snapshot.revision > guard.baseRevision))
    ) {
      actionGuardRef.current = null
    }

    setState((prev) => (isStaleSnapshot(prev, snapshot) ? prev : snapshot))
    setError(null)
  }, [])

  const refresh = useCallback(async (targetGuildId?: string | null) => {
    const id = targetGuildId ?? guildRef.current
    if (!id) {
      setState(null)
      setConnection('offline')
      return null
    }
    const existing = refreshInFlightRef.current.get(id)
    if (existing) return existing

    let pendingRequest!: Promise<PlayerState | null>
    pendingRequest = (async () => {
      try {
        const snapshot = await request<PlayerState>(`/api/player/${id}`)
        if (guildRef.current === id) {
          applyState(snapshot, id)
          setConnection((prev) => (prev === 'live' ? 'live' : 'ready'))
        }
        return snapshot
      } catch (err) {
        if (guildRef.current !== id) return null
        if (err instanceof ApiError && [401, 403].includes(err.status)) {
          setConnection('denied')
          setError('Sin permisos para controlar este servidor.')
        } else {
          setConnection((prev) => (prev === 'live' ? 'live' : 'offline'))
          setError('No se pudo sincronizar el reproductor.')
        }
        return null
      } finally {
        if (refreshInFlightRef.current.get(id) === pendingRequest) {
          refreshInFlightRef.current.delete(id)
        }
      }
    })()

    refreshInFlightRef.current.set(id, pendingRequest)
    return pendingRequest
  }, [applyState])

  useEffect(() => {
    if (!guildId) {
      setState(null)
      setConnection('offline')
      return
    }

    let cancelled = false
    actionGuardRef.current = null
    setConnection('loading')
    setError(null)
    void refresh(guildId)

    const socket = io({
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
    })
    socketRef.current = socket

    const joinGuildRoom = () => {
      if (!cancelled && socket.connected) {
        socket.emit('join', guildId)
      }
    }

    socket.on('connect', () => {
      if (cancelled) return
      joinGuildRoom()
    })

    socket.on('connect_error', (err) => {
      if (cancelled) return
      const msg = String(err?.message || '')
      if (/unauthori/i.test(msg)) {
        setConnection('denied')
        setError('Tu sesión expiró o no tienes permisos en este servidor.')
      } else {
        setConnection((prev) => (prev === 'denied' ? 'denied' : 'offline'))
      }
    })

    socket.on('player:state', (nextState: PlayerState) => {
      if (cancelled || !nextState) return
      if (nextState.guildId && nextState.guildId !== guildId) return
      applyState(nextState, guildId)
      setConnection('live')
    })

    socket.on('player:tick', (tick: PlayerTickPayload) => {
      if (cancelled || !tick) return
      if (tick.guildId && tick.guildId !== guildId) return
      setConnection('live')
      setError(null)

      if (!tick.tick) {
        applyState(tick, guildId)
        return
      }

      const guard = actionGuardRef.current
      if (
        guard &&
        Date.now() < guard.until &&
        tick.sessionId &&
        tick.sessionId === guard.sessionId &&
        typeof tick.revision === 'number' &&
        tick.revision <= guard.baseRevision
      ) {
        return
      }

      const prevSnapshot = stateRef.current
      const needsFullRefresh =
        !prevSnapshot ||
        !prevSnapshot.active ||
        !prevSnapshot.current ||
        prevSnapshot.sessionId !== tick.sessionId ||
        prevSnapshot.playbackId !== tick.playbackId ||
        typeof prevSnapshot.revision !== 'number' ||
        typeof tick.revision !== 'number' ||
        tick.revision !== prevSnapshot.revision

      if (needsFullRefresh) {
        void refresh(guildId)
        return
      }

      setState((prev) => {
        if (
          !prev ||
          !prev.active ||
          !prev.current ||
          prev.sessionId !== tick.sessionId ||
          prev.playbackId !== tick.playbackId ||
          typeof prev.revision !== 'number' ||
          typeof tick.revision !== 'number' ||
          tick.revision !== prev.revision
        ) {
          return prev
        }

        return {
          ...prev,
          active: tick.active ?? prev.active,
          paused: tick.paused ?? prev.paused,
          status: tick.status ?? prev.status,
          playbackRate: tick.playbackRate ?? prev.playbackRate,
          clockRunning: tick.clockRunning ?? prev.clockRunning,
          updatedAt: tick.updatedAt ?? prev.updatedAt,
          current: {
            ...prev.current,
            elapsed: typeof tick.elapsed === 'number' ? tick.elapsed : prev.current.elapsed,
            length: typeof tick.length === 'number' && tick.length > 0 ? tick.length : prev.current.length,
          },
        }
      })
    })

    // Solo hacer fallback HTTP si el WebSocket no está conectado; al volver a la pestaña, re-sincronizar por WS o HTTP.
    const fallbackInterval = setInterval(() => {
      if (!cancelled && document.visibilityState === 'visible' && !socket.connected) {
        void refresh(guildId)
      }
    }, 10000)

    const onVisibilityOrFocus = () => {
      if (cancelled || document.visibilityState !== 'visible') return
      if (socket.connected) joinGuildRoom()
      else void refresh(guildId)
    }
    document.addEventListener('visibilitychange', onVisibilityOrFocus)
    window.addEventListener('focus', onVisibilityOrFocus)

    let rejoinTimer: ReturnType<typeof setTimeout> | null = null
    socket.on('player:error', (payload: { error?: string } | null) => {
      if (cancelled) return
      const code = payload?.error
      if (code === 'not_authenticated' || code === 'no_permission') {
        setConnection('denied')
        setError('Tu sesión o permisos cambiaron. Vuelve a iniciar sesión.')
      } else {
        setConnection('offline')
        if (!rejoinTimer) {
          rejoinTimer = setTimeout(() => {
            rejoinTimer = null
            if (!cancelled && socket.connected) socket.emit('join', guildId)
          }, 2500)
        }
      }
    })

    socket.on('disconnect', () => {
      if (!cancelled) setConnection((prev) => (prev === 'denied' ? 'denied' : 'offline'))
    })

    return () => {
      cancelled = true
      if (rejoinTimer) clearTimeout(rejoinTimer)
      clearInterval(fallbackInterval)
      document.removeEventListener('visibilitychange', onVisibilityOrFocus)
      window.removeEventListener('focus', onVisibilityOrFocus)
      socket.emit('leave', guildId)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [guildId, refresh, applyState])

  const reconnect = useCallback(() => {
    if (!guildId) return
    setConnection('loading')
    void refresh(guildId)
    if (socketRef.current) {
      if (socketRef.current.connected) socketRef.current.emit('join', guildId)
      else socketRef.current.connect()
    }
  }, [guildId, refresh])

  const action = useCallback(
    async (name: PlayerActionName, value?: unknown) => {
      if (!guildId) return { ok: false, error: 'missing_guild' }

      const currentSnapshot = stateRef.current
      if (currentSnapshot && typeof currentSnapshot.revision === 'number') {
        actionGuardRef.current = {
          sessionId: currentSnapshot.sessionId,
          baseRevision: currentSnapshot.revision,
          until: Date.now() + 1400,
        }
      }

      // Instant optimistic update for responsive transport/controls while server confirms.
      setState((prev) => {
        if (!prev?.active) return prev
        if (name === 'pause') return { ...prev, paused: !prev.paused, clockRunning: prev.paused }
        if (name === 'volume' && typeof value === 'number') return { ...prev, volume: value }
        if (name === 'seek' && typeof value === 'number' && prev.current) {
          return { ...prev, current: { ...prev.current, elapsed: value } }
        }
        if (name === 'loop' && (value === 'none' || value === 'track' || value === 'queue')) {
          return { ...prev, loop: value }
        }
        if (name === 'shuffle') return { ...prev, shuffle: !prev.shuffle }
        if (name === 'autoplay') return { ...prev, autoplay: !prev.autoplay }
        if (name === 'filter' && typeof value === 'string') return { ...prev, filter: value }
        return prev
      })

      const isBlockingAction = ['stop', 'clearqueue', 'move'].includes(name)
      if (isBlockingAction) setPending(true)
      try {
        const socket = socketRef.current
        const res = socket?.connected
          ? await new Promise<{ ok: boolean; state?: PlayerState; error?: string }>((resolve) => {
              let settled = false
              const timer = setTimeout(() => {
                if (settled) return
                settled = true
                request<{ ok: boolean; state?: PlayerState; error?: string }>(
                  `/api/player/${guildId}/action`,
                  { method: 'POST', csrfToken, body: { action: name, value } }
                )
                  .then(resolve)
                  .catch((err) =>
                    resolve({
                      ok: false,
                      error: err instanceof ApiError ? err.code || err.message : 'control_failed',
                    })
                  )
              }, 3500)
              socket.emit(
                'player:action',
                { guildId, action: name, value },
                (ack?: { ok: boolean; state?: PlayerState; error?: string }) => {
                  if (settled) return
                  settled = true
                  clearTimeout(timer)
                  resolve(ack || { ok: false, error: 'control_failed' })
                }
              )
            })
          : await request<{ ok: boolean; state?: PlayerState; error?: string }>(
              `/api/player/${guildId}/action`,
              { method: 'POST', csrfToken, body: { action: name, value } }
            )

        actionGuardRef.current = null
        if (res.ok && res.state) {
          applyState(res.state, guildId)
        } else if (!res.ok) {
          void refresh(guildId)
        }
        return res
      } catch (err) {
        actionGuardRef.current = null
        void refresh(guildId)
        const message = err instanceof ApiError ? err.code || err.message : 'control_failed'
        return { ok: false, error: message }
      } finally {
        if (isBlockingAction) setPending(false)
      }
    },
    [guildId, csrfToken, refresh, applyState],
  )

  return { state, connection, error, pending, action, refresh, reconnect, applyState }
}

/**
 * Reads high-precision smoothed playback elapsed time at any moment (ideal for 60fps
 * requestAnimationFrame loops inside lyrics renderers without triggering parent re-renders).
 */
export function useSmoothElapsedReader(state: PlayerState | null): () => number {
  const anchorRef = useRef({
    playbackId: '' as string | undefined,
    base: 0,
    perfAt: 0,
    rate: 1,
    total: Number.POSITIVE_INFINITY,
    running: false,
    paused: true,
    revision: -1 as number | undefined,
  })

  useEffect(() => {
    const base = state?.current?.elapsed ?? 0
    const total = state?.current?.length || Number.POSITIVE_INFINITY
    const rate = typeof state?.playbackRate === 'number' && state.playbackRate > 0 ? state.playbackRate : 1
    const running = Boolean(
      state?.active && state.current && !state.paused && !state.current.isStream && state.clockRunning
    )
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const prev = anchorRef.current

    const predicted = prev.running
      ? Math.min(prev.total, Math.max(0, prev.base + (now - prev.perfAt) * prev.rate))
      : prev.base

    const structuralChange =
      prev.playbackId !== state?.playbackId ||
      prev.paused !== Boolean(state?.paused) ||
      prev.running !== running ||
      prev.rate !== rate ||
      !state?.active ||
      !state.current

    const drift = base - predicted
    // Snap immediately on track change, seek/pause, or large (>380ms) drift;
    // otherwise softly blend 35% of minor tick drift so animations never stutter backwards.
    const nextBase = structuralChange || Math.abs(drift) > 380 ? base : predicted + drift * 0.35

    anchorRef.current = {
      playbackId: state?.playbackId,
      base: Math.min(total, Math.max(0, nextBase)),
      perfAt: now,
      rate,
      total,
      running,
      paused: Boolean(state?.paused),
      revision: state?.revision,
    }
  }, [
    state?.active,
    state?.paused,
    state?.clockRunning,
    state?.playbackRate,
    state?.playbackId,
    state?.revision,
    state?.current?.elapsed,
    state?.current?.length,
    state?.current?.isStream,
  ])

  return useCallback(() => {
    const cur = anchorRef.current
    if (!cur.running) return cur.base
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    return Math.min(cur.total, Math.max(0, cur.base + (now - cur.perfAt) * cur.rate))
  }, [])
}

export function useElapsed(state: PlayerState | null): number {
  const [elapsed, setElapsed] = useState(0)
  const readElapsed = useSmoothElapsedReader(state)

  useEffect(() => {
    setElapsed(readElapsed())

    if (!state?.active || !state.current || state.paused || state.current.isStream || !state.clockRunning) {
      return
    }

    // Update UI React state smoothly (~12fps) so counters & progress bars glide without
    // forcing 60fps full-studio React reconciliation.
    const timer = setInterval(() => {
      setElapsed(readElapsed())
    }, 80)

    return () => clearInterval(timer)
  }, [
    readElapsed,
    state?.active,
    state?.paused,
    state?.clockRunning,
    state?.playbackRate,
    state?.playbackId,
    state?.revision,
    state?.current?.elapsed,
    state?.current?.length,
    state?.current?.isStream,
  ])

  return elapsed
}
