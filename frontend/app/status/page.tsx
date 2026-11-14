'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, CheckCircle2, Clock, Server, Terminal, AlertTriangle } from 'lucide-react'

type HealthPayload = {
  ok: boolean
  ready: boolean
  guilds: number
  uptimeSeconds: number
}

type FeaturesPayload = {
  billing?: { enabled: boolean; showOnWeb: boolean; defaultTier: string }
  topgg?: { enabled: boolean; showOnWeb: boolean; showInBot: boolean; voteUrl: string }
}

function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return `${d}d ${h}h ${m}m`
}

export default function StatusPage() {
  const [health, setHealth] = useState<HealthPayload | null>(null)
  const [features, setFeatures] = useState<FeaturesPayload | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      fetch('/api/public/health').then(r => (r.ok ? r.json() : Promise.reject())),
      fetch('/api/public/features').then(r => (r.ok ? r.json() : {})),
    ])
      .then(([h, f]) => {
        if (!active) return
        setHealth(h)
        setFeatures(f)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main style={{ minHeight: '100vh', padding: '32px 20px', maxWidth: 960, margin: '0 auto' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px', borderRadius: 999, background: 'rgba(123,221,181,0.12)', color: 'var(--success)', fontSize: 13, marginBottom: 10 }}>
            <Activity size={14} /> Telemetría en vivo
          </div>
          <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>OBEY · Estado del Sistema</h1>
        </div>

        <nav style={{ display: 'flex', gap: 10 }}>
          <Link href="/commands" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 14 }}>
            <Terminal size={16} /> Comandos
          </Link>
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, background: 'var(--raised)', border: '1px solid var(--border)', fontSize: 14 }}>
            Panel
          </Link>
        </nav>
      </header>

      {error ? (
        <div style={{ padding: 24, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, color: 'var(--warning)' }}>
          <AlertTriangle size={20} /> No se pudo consultar `/api/public/health` en este momento.
        </div>
      ) : !health ? (
        <div style={{ padding: 24, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
          Consultando estado de la API...
        </div>
      ) : (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div style={{ padding: 20, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, marginBottom: 8 }}>
              <CheckCircle2 size={16} style={{ color: health.ready ? 'var(--success)' : 'var(--warning)' }} /> Estado del Bot
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{health.ready ? 'Online' : 'Inicializando'}</div>
          </div>

          <div style={{ padding: 20, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, marginBottom: 8 }}>
              <Server size={16} style={{ color: 'var(--accent)' }} /> Servidores activos
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{health.guilds}</div>
          </div>

          <div style={{ padding: 20, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', fontSize: 13, marginBottom: 8 }}>
              <Clock size={16} style={{ color: 'var(--accent)' }} /> Uptime
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{formatUptime(health.uptimeSeconds)}</div>
          </div>

          <div style={{ padding: 20, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 8 }}>Módulos públicos</div>
            <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>Planes: <strong>{features?.billing?.showOnWeb ? 'Visibles' : 'En reposo'}</strong></span>
              <span>Top.gg: <strong>{features?.topgg?.showOnWeb ? 'Visible' : 'En reposo'}</strong></span>
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
