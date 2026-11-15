'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Check, ChevronDown, Cpu, HardDrive, Radio, RefreshCw, Sparkles, Users } from 'lucide-react'
import { request } from '../../lib/api'
import { AudioNodePublic, PlayerState } from '../../lib/types'

type NodesResponse = {
  preferenceId: string
  currentId: string
  nodes: AudioNodePublic[]
}

type Props = {
  guildId: string
  csrfToken: string
  state: PlayerState | null
  onNodeChanged?: () => void
}

function pingTone(ping: number | null | undefined) {
  if (typeof ping !== 'number') {
    return {
      pill: 'border-white/10 bg-white/5 text-zinc-400',
      dot: 'bg-zinc-500',
      text: 'text-zinc-400',
      bars: 0,
    }
  }
  if (ping <= 65) {
    return {
      pill: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-300',
      dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]',
      text: 'text-emerald-300',
      bars: 3,
    }
  }
  if (ping <= 140) {
    return {
      pill: 'border-amber-500/30 bg-amber-500/12 text-amber-300',
      dot: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]',
      text: 'text-amber-300',
      bars: 2,
    }
  }
  return {
    pill: 'border-rose-500/30 bg-rose-500/12 text-rose-300',
    dot: 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.65)]',
    text: 'text-rose-300',
    bars: 1,
  }
}

function SignalBars({ ping, online }: { ping: number | null | undefined; online: boolean }) {
  const level = !online ? 0 : pingTone(ping).bars
  const activeColor = level >= 3 ? 'bg-emerald-400' : level === 2 ? 'bg-amber-400' : 'bg-rose-400'
  return (
    <span className="inline-flex items-end gap-0.5" aria-hidden>
      <span className={`h-1.5 w-0.5 rounded-full ${level >= 1 ? activeColor : 'bg-zinc-700'}`} />
      <span className={`h-2.5 w-0.5 rounded-full ${level >= 2 ? activeColor : 'bg-zinc-700'}`} />
      <span className={`h-3.5 w-0.5 rounded-full ${level >= 3 ? activeColor : 'bg-zinc-700'}`} />
    </span>
  )
}

function formatUptimeMs(ms: number | null | undefined) {
  if (typeof ms !== 'number' || ms <= 0) return null
  const totalMinutes = Math.floor(ms / 60_000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const mins = totalMinutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${mins}m`
  return `${Math.max(1, mins)}m`
}

export function NodeSwitcher({ guildId, csrfToken, state, onNodeChanged }: Props) {
  const [open, setOpen] = useState(false)
  const [showOffline, setShowOffline] = useState(false)
  const [data, setData] = useState<NodesResponse | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const fetchNodes = useCallback(
    async (spinner = false) => {
      if (!guildId) return
      if (spinner) setRefreshing(true)
      try {
        const res = await request<NodesResponse>(`/api/player/${guildId}/nodes`)
        setData(res)
        setError(null)
      } catch {
        // Keep previously displayed nodes if polling transiently fails.
      } finally {
        if (spinner) setRefreshing(false)
      }
    },
    [guildId]
  )

  useEffect(() => {
    setData(null)
    setError(null)
  }, [guildId])

  useEffect(() => {
    if (!state?.node?.nodes?.length) {
      void fetchNodes(false)
    }
  }, [fetchNodes, state?.node?.nodes?.length])

  useEffect(() => {
    if (!open) return
    void fetchNodes(false)
    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void fetchNodes(false)
      }
    }, 10_000)
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      clearInterval(interval)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, fetchNodes])

  const nodes = useMemo(() => {
    const list = state?.node?.nodes?.length ? state.node.nodes : data?.nodes || []
    return [...list].sort((a, b) => {
      const aOnline = a.status === 'online' ? 0 : 1
      const bOnline = b.status === 'online' ? 0 : 1
      if (aOnline !== bOnline) return aOnline - bOnline
      const aPing = typeof a.ping === 'number' ? a.ping : 9999
      const bPing = typeof b.ping === 'number' ? b.ping : 9999
      return aPing - bPing
    })
  }, [data?.nodes, state?.node?.nodes])

  const currentId = state?.node?.currentId || state?.node?.id || data?.currentId || 'auto'
  const preferenceId = state?.node?.preferenceId || data?.preferenceId || 'auto'
  const activeNode = nodes.find((n) => n.id === currentId) || nodes.find((n) => n.status === 'online') || null
  const activePing = typeof activeNode?.ping === 'number' ? activeNode.ping : state?.node?.ping ?? null
  const tone = pingTone(activePing)
  const onlineNodes = useMemo(() => nodes.filter((n) => n.status === 'online'), [nodes])
  const inactiveNodes = useMemo(() => nodes.filter((n) => n.status !== 'online'), [nodes])
  const onlineCount = onlineNodes.length
  const visibleNodes = showOffline || onlineNodes.length === 0 ? nodes : onlineNodes

  const handleSelect = async (nodeId: string) => {
    if (!guildId || switchingId) return
    setSwitchingId(nodeId)
    setError(null)
    try {
      const updated = await request<NodesResponse>(`/api/player/${guildId}/nodes`, {
        method: 'POST',
        csrfToken,
        body: { nodeId },
      })
      setData(updated)
      onNodeChanged?.()
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el nodo de audio.')
    } finally {
      setSwitchingId(null)
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Cambiar nodo de audio y ver ping"
        title="Selector de nodo Lavalink y latencia en vivo"
        className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
          open
            ? 'border-rose-500/50 bg-[#0b0b0f] text-white ring-2 ring-rose-500/15'
            : 'border-white/10 bg-[#0b0b0e] text-zinc-200 hover:border-white/25 hover:bg-[#131318]'
        }`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${activeNode?.status === 'online' ? tone.dot : 'bg-zinc-500'}`} />
        <Radio className="hidden h-3.5 w-3.5 shrink-0 text-rose-400 2xl:block" />
        <span className="hidden max-w-[100px] truncate font-semibold 2xl:inline">
          {activeNode?.label || (preferenceId === 'auto' ? 'Nodo Auto' : currentId)}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold ${tone.pill}`}>
          <SignalBars ping={activePing} online={activeNode?.status === 'online'} />
          {typeof activePing === 'number' ? `${activePing}ms` : '—'}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180 text-rose-400' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-0 top-full z-50 mt-2 w-[350px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-white/15 bg-[#060608]/98 shadow-2xl shadow-black/95 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-[#09090c] px-3.5 py-2.5">
              <div>
                <p className="text-xs font-bold text-white">Nodos Lavalink ({onlineCount}/{nodes.length})</p>
                <p className="text-[11px] text-zinc-400">Latencia WebSocket, carga CPU y reproductores</p>
              </div>
              <button
                type="button"
                onClick={() => void fetchNodes(true)}
                disabled={refreshing}
                title="Medir ping ahora"
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin text-rose-400' : ''}`} />
                Ping
              </button>
            </div>

            {error ? (
              <div className="mx-3 mt-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                {error}
              </div>
            ) : null}

            <div className="max-h-80 space-y-1.5 overflow-y-auto p-2">
              <button
                type="button"
                disabled={switchingId !== null}
                onClick={() => void handleSelect('auto')}
                className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                  preferenceId === 'auto'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-white'
                    : 'border-white/5 bg-[#0b0b0e] text-zinc-300 hover:border-white/15 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">Automático (Balanceado)</span>
                    {preferenceId === 'auto' ? (
                      <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Activo
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Elige automáticamente el nodo con menor latencia y penalización.
                  </p>
                </div>
                {switchingId === 'auto' ? (
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-rose-400" />
                ) : preferenceId === 'auto' ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : null}
              </button>

              {visibleNodes.map((node) => {
                const nodeKey = node.id || node.name || ''
                const isOnline = node.status === 'online'
                const isCurrent = Boolean(nodeKey && currentId === nodeKey)
                const isPreferred = Boolean(nodeKey && preferenceId === nodeKey)
                const nodeTone = pingTone(node.ping)
                const uptimeLabel = formatUptimeMs(node.uptime)

                return (
                  <button
                    key={nodeKey || node.label}
                    type="button"
                    disabled={!isOnline || switchingId !== null || !nodeKey}
                    onClick={() => nodeKey && void handleSelect(nodeKey)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      isCurrent
                        ? 'border-rose-500/45 bg-rose-500/10'
                        : isOnline
                          ? 'border-white/5 bg-[#0b0b0e] hover:border-white/15 hover:bg-white/[0.06]'
                          : 'cursor-not-allowed border-white/5 bg-black/50 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            isOnline
                              ? nodeTone.dot
                              : node.status === 'connecting'
                                ? 'bg-amber-400'
                                : 'bg-zinc-600'
                          }`}
                        />
                        <span className="truncate text-xs font-bold text-white">
                          {node.label || node.name || nodeKey}
                        </span>
                        {isCurrent ? (
                          <span className="shrink-0 rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                            En uso
                          </span>
                        ) : null}
                        {isPreferred ? (
                          <span className="shrink-0 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                            Fijado
                          </span>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {switchingId === nodeKey ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-rose-400" />
                        ) : (
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${nodeTone.pill}`}>
                            <SignalBars ping={node.ping} online={isOnline} />
                            {typeof node.ping === 'number' ? `${node.ping} ms` : isOnline ? '—' : 'Offline'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Activity className="h-3 w-3 text-zinc-500" />
                        {node.version ? `v${node.version.slice(0, 16)}` : isOnline ? 'Conectado' : 'Deshabilitado'}
                      </span>
                      {uptimeLabel ? <span>{uptimeLabel} online</span> : null}
                      {typeof node.players === 'number' ? (
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3 text-zinc-500" />
                          {typeof node.playingPlayers === 'number'
                            ? `${node.playingPlayers}/${node.players} activos`
                            : `${node.players} players`}
                        </span>
                      ) : null}
                      {typeof node.cpuLoad === 'number' ? (
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3 text-zinc-500" />
                          {node.cpuLoad}% CPU
                        </span>
                      ) : null}
                      {typeof node.memoryMb === 'number' && node.memoryMb > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="h-3 w-3 text-zinc-500" />
                          {node.memoryMb} MB
                        </span>
                      ) : null}
                    </div>
                  </button>
                )
              })}

              {inactiveNodes.length > 0 && onlineNodes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowOffline((prev) => !prev)}
                  className="mt-1 w-full rounded-xl border border-white/5 bg-black/40 py-1.5 text-center text-[11px] font-medium text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200"
                >
                  {showOffline
                    ? 'Ocultar nodos inactivos'
                    : `Ver ${inactiveNodes.length} nodos deshabilitados / offline`}
                </button>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
