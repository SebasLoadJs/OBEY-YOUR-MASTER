'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Activity, Clock, Database, Disc3, RefreshCw, Server, Terminal, Users } from 'lucide-react'
import { PublicShell, type PublicHealthSnapshot } from '../../components/public-shell'

type StatsPayload = { guilds?: number; users?: number; activePlayers?: number }
type FeaturesPayload = {
  billing?: { enabled: boolean; showOnWeb: boolean; defaultTier: string }
  topgg?: { enabled: boolean; showOnWeb: boolean; showInBot: boolean; voteUrl: string }
}
type NowPlayingItem = {
  guildName?: string
  title?: string
  author?: string
  thumbnail?: string | null
  requester?: string
}

function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return `${d}d ${h}h ${m}m`
}

export default function StatusPage() {
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [stats, setStats] = useState<StatsPayload | null>(null)
  const [features, setFeatures] = useState<FeaturesPayload | null>(null)
  const [tracks, setTracks] = useState<NowPlayingItem[]>([])
  const [lastUpdated, setLastUpdated] = useState<string>('')
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(false)

  const loadAll = useCallback(async () => {
    setRefreshing(true)
    try {
      const [hRes, sRes, fRes, nRes] = await Promise.all([
        fetch('/api/public/health'),
        fetch('/api/stats'),
        fetch('/api/public/features'),
        fetch('/api/nowplaying'),
      ])
      if (!hRes.ok) throw new Error('health_failed')
      const h = await hRes.json()
      const s = sRes.ok ? await sRes.json() : null
      const f = fRes.ok ? await fRes.json() : {}
      const n = nRes.ok ? await nRes.json() : { tracks: [] }
      setHealth(h)
      setStats(s)
      setFeatures(f)
      setTracks(Array.isArray(n?.tracks) ? n.tracks : [])
      setError(false)
      setLastUpdated(new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    } catch {
      setError(true)
    } finally {
      setRefreshing(false)
    }
  }, [])

  const handleManualRefresh = async () => {
    await loadAll()
    toast.success('Telemetría actualizada')
  }

  useEffect(() => {
    loadAll()
    const timer = setInterval(loadAll, 15000)
    return () => clearInterval(timer)
  }, [loadAll])

  const nodes = health?.audioNodes || []
  const onlineNodes = nodes.filter(n => n.status === 'online').length

  return (
    <PublicShell active="status">
      <main className="obey-container obey-aura-bg" style={{ paddingTop: 40, paddingBottom: 72, display: 'grid', gap: 22 }}>
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, position: 'relative', zIndex: 1 }}
        >
          <div style={{ display: 'grid', gap: 10 }}>
            <span className={`obey-pill ${error ? 'obey-pill-signal' : health?.ready ? 'obey-pill-ok' : ''}`} style={{ width: 'fit-content' }}>
              <span className={!error && health?.ready ? 'obey-dot-live' : 'obey-dot-warn'} />
              {error ? 'Error de consulta' : health?.ready ? 'Todos los sistemas operativos' : 'Conectando con el bot...'}
            </span>
            <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', letterSpacing: '-0.03em' }}>
              Estado y telemetría
            </h1>
            <p style={{ color: 'var(--muted)' }}>
              Monitorización en vivo del gateway de Discord, base de datos y nodos de audio NyxLink.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {lastUpdated ? (
              <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                Actualizado {lastUpdated}
              </span>
            ) : null}
            <button type="button" className="obey-btn" onClick={handleManualRefresh} disabled={refreshing}>
              <RefreshCw size={15} />
              {refreshing ? 'Actualizando...' : 'Actualizar'}
            </button>
          </div>
        </motion.header>

        <section className="obey-status-grid">
          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Activity size={15} style={{ color: health?.ready ? 'var(--success)' : 'var(--warning)' }} />
              Gateway Discord
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{health ? (health.ready ? 'Online' : 'Inicializando') : '—'}</div>
            <div className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
              Latencia WS: {typeof health?.pingMs === 'number' ? `${health.pingMs} ms` : '—'}
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Server size={15} style={{ color: 'var(--signal)' }} />
              Servidores y usuarios
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{stats?.guilds ?? health?.guilds ?? '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Users size={13} />
              {typeof stats?.users === 'number' ? `${stats.users.toLocaleString('es-ES')} usuarios` : 'Consultando...'}
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Clock size={15} style={{ color: 'var(--accent)' }} />
              Tiempo activo
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{health ? formatUptime(health.uptimeSeconds) : '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {stats?.activePlayers ?? 0} reproductor(es) activo(s)
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Terminal size={15} style={{ color: 'var(--success)' }} />
              Comandos activos
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{health?.commandsCount ?? '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {health?.slashRootsCount ? `${health.slashRootsCount} grupos slash raíz` : 'Catálogo sincronizado'}
            </div>
          </div>
        </section>

        <section className="obey-split-2">
          <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: 19 }}>Clúster de audio NyxLink</h2>
                <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4 }}>
                  Nodos públicos disponibles para reproducción 24/7 y failover automático.
                </p>
              </div>
              <span className="obey-pill obey-pill-ok">
                {nodes.length ? `${onlineNodes}/${nodes.length} disponibles` : 'Sin datos'}
              </span>
            </div>

            {nodes.length === 0 ? (
              <div className="obey-card-raised" style={{ padding: 18, color: 'var(--muted)', fontSize: 14 }}>
                No se recibieron nodos públicos todavía. Revisa en unos segundos tras el arranque.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {nodes.map(node => {
                  const isOk = node.status === 'online'
                  return (
                    <div
                      key={node.id}
                      className="obey-card-raised"
                      style={{
                        padding: '12px 14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span className={isOk ? 'obey-dot-live' : 'obey-dot-warn'} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14.5 }}>{node.label || node.id}</div>
                          <div className="obey-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                            {node.id}
                            {node.version
                              ? ` · v${node.version.length > 18 ? `${node.version.slice(0, 12)}…` : node.version}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className="obey-mono"
                        style={{
                          fontSize: 11.5,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: isOk ? 'rgba(52,211,153,0.12)' : 'rgba(245,158,11,0.12)',
                          color: isOk ? 'var(--success)' : 'var(--warning)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        {node.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gap: 18 }}>
            <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
              <h2 style={{ fontSize: 19 }}>Subsistemas del servicio</h2>
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                    <Database size={15} style={{ color: 'var(--success)' }} />
                    MongoDB persistencia
                  </span>
                  <strong style={{ fontSize: 13, color: health?.database ? 'var(--success)' : 'var(--warning)' }}>
                    {health?.database ? 'Conectado' : 'Pendiente'}
                  </strong>
                </div>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14 }}>Planes y licencias</span>
                  <strong style={{ fontSize: 13, color: 'var(--muted)' }}>
                    {features?.billing?.showOnWeb ? 'Activo' : 'En reposo'}
                  </strong>
                </div>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14 }}>Votación Top.gg</span>
                  <strong style={{ fontSize: 13, color: 'var(--muted)' }}>
                    {features?.topgg?.showOnWeb ? 'Activo' : 'En reposo'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: 19 }}>Sesiones en reproducción</h2>
                <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {tracks.length} activas
                </span>
              </div>

              {tracks.length === 0 ? (
                <div className="obey-card-raised" style={{ padding: 16, fontSize: 13.5, color: 'var(--muted)' }}>
                  No hay pistas activas públicas en este instante. Los reproductores listos aparecen aquí en tiempo real.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {tracks.slice(0, 4).map((t, i) => (
                    <div key={`${t.title}-${i}`} className="obey-card-raised" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Disc3 size={18} style={{ color: 'var(--signal)', flex: 'none' }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.title || 'Pista en curso'}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.author || 'Artista'} {t.guildName ? `· ${t.guildName}` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/panel/" className="obey-btn obey-btn-signal">
                  Controlar desde panel
                </a>
                <Link href="/commands/" className="obey-btn">
                  Ver comandos
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  )
}
