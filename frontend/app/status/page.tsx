'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, ArrowLeft, Database, Radio, Server } from 'lucide-react'
import { request } from '../../lib/api'

type PublicHealthSnapshot = {
  ok: boolean
  ready: boolean
  guilds: number
  uptimeSeconds: number
  botName: string
  pingMs: number | null
  database: boolean
  commandsCount: number
  audioNodes?: Array<{ id?: string; name?: string; connected?: boolean; ready?: boolean; ping?: number }>
}

export default function StatusPage() {
  const [data, setData] = useState<PublicHealthSnapshot | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    request<PublicHealthSnapshot>('/api/public/health')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [])

  const formatUptime = (sec = 0) => {
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    return `${h}h ${m}m`
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </Link>
        <Link
          href="/panel"
          className="rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
        >
          Abrir Panel
        </Link>
      </header>

      <main className="mx-auto max-w-4xl px-6 pb-20 pt-6">
        <h1 className="text-2xl font-bold text-white">Estado del Sistema</h1>
        <p className="mt-1 text-xs text-zinc-400">Salud del bot, base de datos y nodos Lavalink</p>

        {loading ? (
          <p className="mt-8 text-sm text-zinc-400">Consultando estado…</p>
        ) : !data ? (
          <div className="mt-8 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            No se pudo conectar con la API del bot en este momento.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Activity className="h-4 w-4 text-rose-400" />
                  Bot Discord
                </div>
                <p className="mt-2 text-lg font-bold text-white">
                  {data.ready ? 'En línea' : 'Iniciando'}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Ping: {data.pingMs !== null ? `${data.pingMs} ms` : '—'} · Uptime: {formatUptime(data.uptimeSeconds)}
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Database className="h-4 w-4 text-rose-400" />
                  MongoDB
                </div>
                <p className="mt-2 text-lg font-bold text-white">
                  {data.database ? 'Conectada' : 'Desconectada'}
                </p>
                <p className="mt-1 text-xs text-zinc-500">Persistencia de sesiones y música</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <Server className="h-4 w-4 text-rose-400" />
                  Alcance
                </div>
                <p className="mt-2 text-lg font-bold text-white">{data.guilds} servidores</p>
                <p className="mt-1 text-xs text-zinc-500">{data.commandsCount} comandos activos</p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
                <Radio className="h-4 w-4 text-rose-400" />
                Nodos de Audio
              </div>
              {!data.audioNodes || data.audioNodes.length === 0 ? (
                <p className="text-xs text-zinc-500">Sin información pública de nodos disponible.</p>
              ) : (
                <div className="space-y-2">
                  {data.audioNodes.map((node, idx) => (
                    <div
                      key={node.id || node.name || idx}
                      className="flex items-center justify-between rounded-xl bg-white/[0.03] px-4 py-2.5 text-xs"
                    >
                      <span className="font-semibold text-white">{node.name || node.id || `Nodo ${idx + 1}`}</span>
                      <span className={node.ready || node.connected ? 'text-emerald-400' : 'text-amber-400'}>
                        {node.ready || node.connected ? 'Disponible' : 'Reconectando'}
                        {typeof node.ping === 'number' ? ` · ${node.ping} ms` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
