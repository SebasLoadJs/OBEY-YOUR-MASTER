'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, Disc3, LayoutDashboard, ShieldCheck, Terminal, Vote } from 'lucide-react'

type HealthData = { ok: boolean; ready: boolean; guilds: number; uptimeSeconds: number }
type StatsData = { guilds?: number; users?: number; activePlayers?: number }
type FeaturesData = { topgg?: { enabled: boolean; voteUrl: string | null } }

export default function HomePage() {
  const [health, setHealth] = useState<HealthData | null>(null)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [features, setFeatures] = useState<FeaturesData | null>(null)

  useEffect(() => {
    fetch('/api/public/health').then(r => r.ok ? r.json() : null).then(d => d && setHealth(d)).catch(() => {})
    fetch('/api/stats').then(r => r.ok ? r.json() : null).then(d => d && setStats(d)).catch(() => {})
    fetch('/api/public/features').then(r => r.ok ? r.json() : null).then(d => d && setFeatures(d)).catch(() => {})
  }, [])

  const cards = [
    { icon: Disc3, title: 'Música Hi-Fi', text: 'Cola en tiempo real, nodos dedicados, letras y controles sincronizados con Discord.' },
    { icon: ShieldCheck, title: 'Moderación y Seguridad', text: 'Registros, sanciones, anti-nuke, tickets y permisos verificados al instante.' },
    { icon: LayoutDashboard, title: 'Panel Unificado', text: 'Configura bienvenida, idioma, prefijo, DJ roles y biblioteca desde la web.' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)' }}>
      <header style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 18 }}>
          <span style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg, var(--action), #4752c4)', display: 'grid', placeItems: 'center', color: '#fff' }}>O</span>
          <span>OBEY <small style={{ fontWeight: 400, color: 'var(--muted)' }}>Your Master</small></span>
        </Link>
        <nav style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/commands" style={{ padding: '8px 14px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 14 }}>Comandos</Link>
          <Link href="/status" style={{ padding: '8px 14px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 14 }}>Estado</Link>
          {features?.topgg?.enabled && features.topgg.voteUrl && (
            <a href={features.topgg.voteUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 14 }}>
              <Vote size={15} /> Votar
            </a>
          )}
          <a href="/panel/" style={{ padding: '8px 16px', borderRadius: 10, background: 'var(--action)', color: '#fff', fontWeight: 600, fontSize: 14 }}>Abrir panel</a>
        </nav>
      </header>

      <main style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 24px 80px' }}>
        <section style={{ padding: '40px 32px', borderRadius: 20, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 20 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, width: 'fit-content', padding: '6px 12px', borderRadius: 999, background: 'var(--raised)', border: '1px solid var(--border)', fontSize: 13, color: 'var(--accent)' }}>
            <Activity size={14} /> {health?.ok && health?.ready ? 'Sistema operativo' : 'Panel Web & Bot Discord'}
          </span>
          <h1 style={{ margin: 0, fontSize: 'clamp(2rem, 4vw, 3rem)', lineHeight: 1.1 }}>Control total de tu servidor Discord en un solo lugar</h1>
          <p style={{ margin: 0, maxWidth: 680, color: 'var(--muted)', fontSize: 17, lineHeight: 1.6 }}>
            Reproductor de música en vivo, configuración de bienvenida, registros de auditoría, tarjetas y administración directa sincronizada con tu comunidad.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', paddingTop: 4 }}>
            <a href="/panel/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 20px', borderRadius: 12, background: 'var(--action)', color: '#fff', fontWeight: 600 }}>
              <LayoutDashboard size={17} /> Ir al Panel
            </a>
            <Link href="/commands" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 20px', borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)', fontWeight: 500 }}>
              <Terminal size={17} /> Explorar Comandos
            </Link>
          </div>
          {(health || stats) && (
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 14, color: 'var(--muted)' }}>
              <span><strong style={{ color: 'var(--text)' }}>{stats?.guilds ?? health?.guilds ?? '—'}</strong> servidores</span>
              <span><strong style={{ color: 'var(--text)' }}>{typeof stats?.users === 'number' ? stats.users.toLocaleString('es-ES') : '—'}</strong> usuarios</span>
              <span>Reproductores activos: <strong style={{ color: 'var(--text)' }}>{stats?.activePlayers ?? 0}</strong></span>
            </div>
          )}
        </section>

        <section style={{ marginTop: 28, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          {cards.map(({ icon: Icon, title, text }) => (
            <article key={title} style={{ padding: 22, borderRadius: 16, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <Icon size={22} color="var(--accent)" />
              <h2 style={{ margin: '12px 0 8px', fontSize: 18 }}>{title}</h2>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.55 }}>{text}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}
