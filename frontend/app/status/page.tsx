'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Activity, Clock, Database, Disc3, RefreshCw, Server, Terminal, Users } from 'lucide-react'
import { PublicShell, type PublicHealthSnapshot } from '../../components/public-shell'
import { Button, ErrorBanner, StatusBadge } from '../../components/ui'
import { useI18n } from '../../lib/i18n'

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
  const { locale, t, formatNumber } = useI18n()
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
      setLastUpdated(new Date().toLocaleTimeString(locale === 'en' ? 'en-US' : 'es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    } catch {
      setError(true)
    } finally {
      setRefreshing(false)
    }
  }, [locale])

  const handleManualRefresh = async () => {
    await loadAll()
    toast.success(locale === 'en' ? 'Telemetry updated' : 'Telemetría actualizada')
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
          transition={{ duration: 0.28 }}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, position: 'relative', zIndex: 1 }}
        >
          <div style={{ display: 'grid', gap: 10 }}>
            <StatusBadge tone={error ? 'danger' : health?.ready ? 'live' : 'gold'} dot>
              {error
                ? locale === 'en'
                  ? 'Telemetry unreachable'
                  : 'Error de consulta'
                : health?.ready
                  ? locale === 'en'
                    ? 'All systems operational'
                    : 'Todos los sistemas operativos'
                  : locale === 'en'
                    ? 'Connecting to bot…'
                    : 'Conectando con el bot…'}
            </StatusBadge>
            <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', letterSpacing: '-0.03em', margin: 0 }}>
              {locale === 'en' ? 'Status & Telemetry' : 'Estado y telemetría'}
            </h1>
            <p style={{ color: 'var(--muted)', margin: 0 }}>
              {locale === 'en'
                ? 'Realtime health check for Discord Gateway, MongoDB persistence and NyxLink audio nodes.'
                : 'Monitorización en vivo del gateway de Discord, base de datos y nodos de audio NyxLink.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {lastUpdated ? (
              <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                {locale === 'en' ? 'Updated' : 'Actualizado'} {lastUpdated}
              </span>
            ) : null}
            <Button variant="secondary" onClick={handleManualRefresh} disabled={refreshing}>
              <RefreshCw size={14} aria-hidden="true" />
              {refreshing ? (locale === 'en' ? 'Updating…' : 'Actualizando…') : t('state.refresh')}
            </Button>
          </div>
        </motion.header>

        {error ? (
          <ErrorBanner
            message={locale === 'en' ? 'Could not reach /api/public/health.' : 'No se pudo consultar el estado del servicio.'}
            onRetry={loadAll}
            retryLabel={t('state.retry')}
          />
        ) : null}

        <section className="obey-status-grid">
          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Activity size={15} aria-hidden="true" style={{ color: health?.ready ? 'var(--success)' : 'var(--warning)' }} />
              Discord Gateway
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{health ? (health.ready ? 'Online' : locale === 'en' ? 'Booting' : 'Iniciando') : '—'}</div>
            <div className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
              WS Ping: {typeof health?.pingMs === 'number' ? `${health.pingMs} ms` : '—'}
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Server size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              {locale === 'en' ? 'Servers & Users' : 'Servidores y usuarios'}
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }} className="ph-mono">{stats?.guilds ?? health?.guilds ?? '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Users size={13} aria-hidden="true" />
              {typeof stats?.users === 'number' ? `${formatNumber(stats.users)} ${locale === 'en' ? 'users' : 'usuarios'}` : '…'}
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Clock size={15} aria-hidden="true" style={{ color: 'var(--gold)' }} />
              Uptime
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }} className="ph-mono">{health ? formatUptime(health.uptimeSeconds) : '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {stats?.activePlayers ?? 0} {locale === 'en' ? 'active player(s)' : 'reproductor(es) activo(s)'}
            </div>
          </div>

          <div className="obey-card" style={{ padding: 20, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13 }}>
              <Terminal size={15} aria-hidden="true" style={{ color: 'var(--success)' }} />
              {locale === 'en' ? 'Slash Commands' : 'Comandos activos'}
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }} className="ph-mono">{health?.commandsCount ?? '—'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {health?.slashRootsCount ? `${health.slashRootsCount} root slash groups` : locale === 'en' ? 'Catalog synced' : 'Catálogo sincronizado'}
            </div>
          </div>
        </section>

        <section className="obey-split-2">
          <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ fontSize: 19, margin: 0 }}>{locale === 'en' ? 'NyxLink Audio Cluster' : 'Clúster de audio NyxLink'}</h2>
                <p style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4, marginBottom: 0 }}>
                  {locale === 'en' ? 'Public nodes for 24/7 playback and automatic failover.' : 'Nodos públicos disponibles para reproducción 24/7 y failover automático.'}
                </p>
              </div>
              <StatusBadge tone="live" dot>
                {nodes.length ? `${onlineNodes}/${nodes.length} ${locale === 'en' ? 'available' : 'disponibles'}` : '—'}
              </StatusBadge>
            </div>

            {nodes.length === 0 ? (
              <div className="obey-card-raised" style={{ padding: 18, color: 'var(--muted)', fontSize: 14 }}>
                {locale === 'en' ? 'No public audio nodes reported yet.' : 'No se recibieron nodos públicos todavía.'}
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
                        <span className={isOk ? 'obey-dot-live' : 'obey-dot-warn'} aria-hidden="true" />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14.5 }}>{node.label || node.id}</div>
                          <div className="ph-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                            {node.id}
                            {node.version ? ` · v${node.version.length > 18 ? `${node.version.slice(0, 12)}…` : node.version}` : ''}
                          </div>
                        </div>
                      </div>
                      <StatusBadge tone={isOk ? 'live' : 'gold'}>{node.status}</StatusBadge>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gap: 18 }}>
            <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
              <h2 style={{ fontSize: 19, margin: 0 }}>{locale === 'en' ? 'Core Subsystems' : 'Subsistemas del servicio'}</h2>
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                    <Database size={15} aria-hidden="true" style={{ color: 'var(--success)' }} />
                    MongoDB
                  </span>
                  <strong style={{ fontSize: 13, color: health?.database ? 'var(--success)' : 'var(--warning)' }}>
                    {health?.database ? (locale === 'en' ? 'Connected' : 'Conectado') : locale === 'en' ? 'Pending' : 'Pendiente'}
                  </strong>
                </div>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14 }}>{locale === 'en' ? 'Billing & tiers' : 'Planes y licencias'}</span>
                  <strong style={{ fontSize: 13, color: 'var(--muted)' }}>
                    {features?.billing?.showOnWeb ? (locale === 'en' ? 'Active' : 'Activo') : locale === 'en' ? 'Standby' : 'En reposo'}
                  </strong>
                </div>
                <div className="obey-card-raised" style={{ padding: '11px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14 }}>Top.gg</span>
                  <strong style={{ fontSize: 13, color: 'var(--muted)' }}>
                    {features?.topgg?.showOnWeb ? (locale === 'en' ? 'Active' : 'Activo') : locale === 'en' ? 'Standby' : 'En reposo'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: 19, margin: 0 }}>{locale === 'en' ? 'Live Playback Sessions' : 'Sesiones en reproducción'}</h2>
                <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {tracks.length} {locale === 'en' ? 'active' : 'activas'}
                </span>
              </div>

              {tracks.length === 0 ? (
                <div className="obey-card-raised" style={{ padding: 16, fontSize: 13.5, color: 'var(--muted)' }}>
                  {locale === 'en'
                    ? 'No public tracks playing right now. Active voice sessions appear here in realtime.'
                    : 'No hay pistas activas públicas en este instante. Los reproductores listos aparecen aquí en tiempo real.'}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {tracks.slice(0, 4).map((tr, i) => (
                    <div key={`${tr.title}-${i}`} className="obey-card-raised" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Disc3 size={18} aria-hidden="true" style={{ color: 'var(--accent)', flex: 'none' }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tr.title || (locale === 'en' ? 'Active track' : 'Pista en curso')}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {tr.author || 'Artist'} {tr.guildName ? `· ${tr.guildName}` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a href="/panel/" className="ph-btn ph-btn-primary ph-btn-md">
                  {locale === 'en' ? 'Open Control Center' : 'Controlar desde panel'}
                </a>
                <Link href="/commands/" className="ph-btn ph-btn-secondary ph-btn-md">
                  {t('nav.commands')}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  )
}
