'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Menu, Terminal, Activity, LayoutDashboard, Home, X } from 'lucide-react'

export type PublicHealthSnapshot = {
  ok: boolean
  ready: boolean
  guilds: number
  uptimeSeconds: number
  botName?: string
  avatarUrl?: string | null
  pingMs?: number | null
  database?: boolean
  commandsCount?: number
  slashRootsCount?: number
  audioNodes?: Array<{ id: string; label: string; status: string; version?: string | null }>
}

const INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1460818547193417931&scope=bot+applications.commands&permissions=8'

export function ObeyMark({ avatarUrl }: { avatarUrl?: string | null }) {
  return (
    <span className="obey-emblem" aria-hidden="true">
      {avatarUrl ? (
        <img src={avatarUrl} alt="" width={36} height={36} />
      ) : (
        <svg viewBox="0 0 36 36" width="24" height="24" fill="none">
          <circle cx="18" cy="18" r="10.5" stroke="#fff" strokeWidth="2.8" />
          <path d="M18 11.5v13M13 18h10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}

export function PublicShell({
  active,
  children,
}: {
  active: 'home' | 'commands' | 'status'
  children: React.ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)

  useEffect(() => {
    let mounted = true
    fetch('/api/public/health')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (mounted && data) setHealth(data)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div className="obey-page">
      <header className="obey-header">
        <div className="obey-header-inner">
          <Link href="/" className="obey-brand">
            <ObeyMark avatarUrl={health?.avatarUrl} />
            <span className="obey-brand-text">
              <span className="obey-brand-title">OBEY YOUR MASTER</span>
              <span className="obey-brand-sub">
                <span className={health?.ready ? 'obey-dot-live' : 'obey-dot-warn'} />
                {health ? (health.ready ? 'En línea' : 'Iniciando') : 'Consola Discord'}
              </span>
            </span>
          </Link>

          <nav className="obey-nav" aria-label="Navegación principal">
            <Link href="/" className="obey-nav-link" aria-current={active === 'home' ? 'page' : undefined}>
              Inicio
            </Link>
            <Link href="/commands/" className="obey-nav-link" aria-current={active === 'commands' ? 'page' : undefined}>
              Comandos
            </Link>
            <Link href="/status/" className="obey-nav-link" aria-current={active === 'status' ? 'page' : undefined}>
              Estado
            </Link>
            <a href="/panel/" className="obey-nav-link">
              Panel Web
            </a>
          </nav>

          <div className="obey-header-actions">
            <a href="/panel/" className="obey-btn">
              <LayoutDashboard size={15} />
              Panel
            </a>
            <a href={INVITE_URL} target="_blank" rel="noreferrer" className="obey-btn obey-btn-discord">
              Añadir a Discord
              <ExternalLink size={14} />
            </a>
          </div>

          <button
            type="button"
            className="obey-mobile-toggle"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(v => !v)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className={`obey-mobile-drawer${menuOpen ? ' open' : ''}`}>
          <Link href="/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Home size={15} /> Inicio
            </span>
          </Link>
          <Link href="/commands/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={15} /> Comandos
            </span>
          </Link>
          <Link href="/status/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Activity size={15} /> Estado
            </span>
          </Link>
          <a href="/panel/" className="obey-btn">
            <LayoutDashboard size={15} /> Abrir Panel Web
          </a>
          <a href={INVITE_URL} target="_blank" rel="noreferrer" className="obey-btn obey-btn-discord">
            Añadir a Discord <ExternalLink size={14} />
          </a>
        </div>
      </header>

      <div className="obey-main">{children}</div>

      <footer className="obey-footer">
        <div className="obey-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ObeyMark avatarUrl={health?.avatarUrl} />
            <span>
              <strong style={{ color: 'var(--text)' }}>OBEY YOUR MASTER</strong> · Bot de Discord y consola web
            </span>
          </div>
          <div className="obey-footer-links">
            <Link href="/commands/">Comandos</Link>
            <Link href="/status/">Estado</Link>
            <a href="/panel/">Panel</a>
            <a href="/privacy.html">Privacidad</a>
            <a href="/terms.html">Condiciones</a>
            <a href="https://discord.gg/QJeavgKU" target="_blank" rel="noreferrer">Soporte</a>
            <a href="https://github.com/SebasLoadJs/OBEY-YOUR-MASTER" target="_blank" rel="noreferrer">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
