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

export function useMusic(guildId: string | null, csrfToken: string) {
  const [state, setState] = useState<PlayerState | null>(null)
  const [connection, setConnection] = useState<MusicConnection>('loading')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const guildRef = useRef<string | null>(guildId)
  guildRef.current = guildId

  const refresh = useCallback(async (targetGuildId?: string | null) => {
    const id = targetGuildId ?? guildRef.current
    if (!id) {
      setState(null)
      setConnection('offline')
      return null
    }
    try {
      const snapshot = await request<PlayerState>(`/api/player/${id}`)
      if (guildRef.current === id) {
        setState(snapshot)
        setError(null)
        setConnection((prev) => (prev === 'live' ? 'live' : 'ready'))
      }
      return snapshot
    } catch (err) {
      if (guildRef.current !== id) return null
      if (err instanceof ApiError && [401, 403].includes(err.status)) {
        setConnection('denied')
        setError('Sin permisos para controlar este servidor.')
      } else {
        setConnection('offline')
        setError('No se pudo sincronizar el reproductor.')
      }
      return null
    }
  }, [])

  useEffect(() => {
    if (!guildId) {
      setState(null)
      setConnection('offline')
      return
    }

    let cancelled = false
    setConnection('loading')
    setError(null)
    void refresh(guildId)

    const socket = io({
      withCredentials: true,
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket

    socket.on('connect', () => {
      if (cancelled) return
      socket.emit('join', guildId)
      setConnection('live')
    })

    socket.on('player:state', (nextState: PlayerState) => {
      if (cancelled) return
      setState(nextState)
      setError(null)
      setConnection('live')
    })

    socket.on('player:error', (payload: { error?: string } | null) => {
      if (cancelled) return
      const code = payload?.error
      if (code === 'not_authenticated' || code === 'no_permission') {
        setConnection('denied')
        setError('Tu sesión o permisos cambiaron. Vuelve a iniciar sesión.')
      } else {
        setConnection('offline')
      }
    })

    socket.on('disconnect', () => {
      if (!cancelled) setConnection((prev) => (prev === 'denied' ? 'denied' : 'offline'))
    })

    return () => {
      cancelled = true
      socket.emit('leave', guildId)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [guildId, refresh])

  const reconnect = useCallback(() => {
    if (!guildId) return
    setConnection('loading')
    void refresh(guildId)
    if (socketRef.current) {
      socketRef.current.connect()
      socketRef.current.emit('join', guildId)
    }
  }, [guildId, refresh])

  const action = useCallback(
    async (name: PlayerActionName, value?: unknown) => {
      if (!guildId) return { ok: false, error: 'missing_guild' }
      setPending(true)
      try {
        const res = await request<{ ok: boolean; state?: PlayerState; error?: string }>(
          `/api/player/${guildId}/action`,
          {
            method: 'POST',
            csrfToken,
            body: { action: name, value },
          },
        )
        if (res.ok && res.state) {
          setState(res.state)
          setError(null)
        }
        return res
      } catch (err) {
        const message = err instanceof ApiError ? err.code || err.message : 'control_failed'
        return { ok: false, error: message }
      } finally {
        setPending(false)
      }
    },
    [guildId, csrfToken],
  )

  return { state, connection, error, pending, action, refresh, reconnect }
}

export function useElapsed(state: PlayerState | null): number {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const base = state?.current?.elapsed ?? 0
    setElapsed(base)

    if (!state?.active || !state.current || state.paused || state.current.isStream || !state.clockRunning) {
      return
    }

    const rate = typeof state.playbackRate === 'number' && state.playbackRate > 0 ? state.playbackRate : 1
    const startedAt = performance.now()
    const total = state.current.length || Number.POSITIVE_INFINITY
    let rafId = 0

    const tick = () => {
      const delta = (performance.now() - startedAt) * rate
      setElapsed(Math.min(total, Math.max(0, base + delta)))
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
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

  return elapsed
}
