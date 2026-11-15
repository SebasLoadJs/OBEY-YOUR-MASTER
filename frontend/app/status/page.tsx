'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Activity, Database, Disc3, Radio, RefreshCw, Server, Users } from 'lucide-react'
import { BotAvatar, PublicFooter, PublicNavbar } from '../../components/PublicChrome'
import type { AudioNodePublic } from '../../lib/types'
import { OBEY_LINKS, usePublicHealth } from '../../lib/use-public-health'

export default function StatusPage() {
  const { health: data, loading, refresh } = usePublicHealth(15000)
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await refresh()
    } finally {
      setTimeout(() => setRefreshing(false), 300)
    }
  }

  const formatUptime = (sec = 0) => {
    const d = Math.floor(sec / 86400)
    const h = Math.floor((sec % 86400) / 3600)
    const m = Math.floor((sec % 3600) / 60)
    return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`
  }

  const nodeStatusMeta = (node: AudioNodePublic) => {
    const status = node.status || (node.ready || node.connected ? 'online' : 'connecting')
    if (status === 'online') {
      return {
        label: 'En línea',
        dot: 'bg-emerald-400',
        pill: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
      }
    }
    if (status === 'disabled') {
      return {
        label: 'Desactivado',
        dot: 'bg-zinc-500',
        pill: 'border-white/10 bg-white/5 text-zinc-400',
      }
    }
    if (status === 'offline') {
      return {
        label: 'Fuera de línea',
        dot: 'bg-rose-400',
        pill: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
      }
    }
    return {
      label: 'Conectando',
      dot: 'bg-amber-400',
      pill: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0c] text-zinc-100">
      <PublicNavbar active="status" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 pb-20 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-br from-[#191118] via-[#121217] to-[#0d0d11] p-6"
        >
          <div className="flex items-center gap-4">
            <BotAvatar size={58} showPulse />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold text-white sm:text-2xl">
                  {data?.botName || 'OBEY YOUR MASTER'}
                </h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    data?.ready
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {data?.ready ? 'Operativo' : loading ? 'Consultando…' : 'Sin conexión'}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                Salud en tiempo real del bot, base de datos MongoDB y pool de nodos Lavalink v4
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={data?.supportServer || OBEY_LINKS.supportServer}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
            >
              Soporte OBEY
            </a>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
        </motion.div>

        {loading && !data ? (
          <p className="mt-8 text-sm text-zinc-400">Consultando estado del sistema…</p>
        ) : !data ? (
          <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            No se pudo conectar con la API del bot en este momento.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: <Activity className="h-4 w-4 text-rose-400" />,
                  label: 'Gateway Discord',
                  value: data.ready ? 'En línea' : 'Iniciando',
                  sub: `Ping: ${data.pingMs !== null ? `${data.pingMs} ms` : '—'} · ${formatUptime(data.uptimeSeconds)}`,
                },
                {
                  icon: <Database className="h-4 w-4 text-rose-400" />,
                  label: 'MongoDB',
                  value: data.database ? 'Conectada' : 'Desconectada',
                  sub: 'Configuración, logs y música',
                },
                {
                  icon: <Server className="h-4 w-4 text-rose-400" />,
                  label: 'Servidores',
                  value: `${data.guilds}`,
                  sub: `${data.commandsCount} comandos activos`,
                },
                {
                  icon: <Users className="h-4 w-4 text-rose-400" />,
                  label: 'Comunidad & Audio',
                  value: `${data.users ?? 0} usuarios`,
                  sub: `${data.players ?? 0} reproductores activos`,
                },
              ].map((card, i) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.05 }}
                  className="rounded-2xl border border-white/10 bg-[#121217] p-5 transition hover:border-white/20"
                >
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    {card.icon}
                    {card.label}
                  </div>
                  <p className="mt-2 text-lg font-bold text-white">{card.value}</p>
                  <p className="mt-1 text-xs text-zinc-500">{card.sub}</p>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.15 }}
              className="rounded-2xl border border-white/10 bg-[#121217] p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Radio className="h-4 w-4 text-rose-400" />
                  Nodos de Audio (Lavalink / NodeLink)
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Disc3 className="h-3.5 w-3.5 text-rose-400" />
                  Selección automática con failover
                </span>
              </div>
              {!data.audioNodes || data.audioNodes.length === 0 ? (
                <p className="text-xs text-zinc-500">Sin información pública de nodos disponible.</p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {data.audioNodes.map((node, idx) => {
                    const meta = nodeStatusMeta(node)
                    return (
                      <motion.div
                        key={node.id || node.label || node.name || idx}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: idx * 0.03 }}
                        className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">
                            {node.label || node.name || node.id || `Nodo ${idx + 1}`}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-400">
                            <span>{node.version ? `v${node.version}` : 'Audio node'}</span>
                            {typeof node.ping === 'number' ? (
                              <span
                                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  node.ping <= 65
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : node.ping <= 140
                                      ? 'bg-amber-500/15 text-amber-300'
                                      : 'bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {node.ping} ms
                              </span>
                            ) : null}
                            {typeof node.players === 'number' ? (
                              <span>
                                {typeof node.playingPlayers === 'number'
                                  ? `${node.playingPlayers}/${node.players} players`
                                  : `${node.players} players`}
                              </span>
                            ) : null}
                            {typeof node.cpuLoad === 'number' ? <span>{node.cpuLoad}% CPU</span> : null}
                            {typeof node.memoryMb === 'number' ? <span>{node.memoryMb} MB</span> : null}
                          </div>
                        </div>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.pill}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  )
}
