'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Activity, ExternalLink, Globe, Home, LayoutDashboard, Menu, Terminal, X } from 'lucide-react'
import { useI18n } from '../lib/i18n'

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

export const INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1460818547193417931&scope=bot+applications.commands&permissions=8'

export function ObeyMark({ avatarUrl, size = 36 }: { avatarUrl?: string | null; size?: number }) {
  const src = avatarUrl || '/wild-joker.png'
  return (
    <span className="obey-emblem" style={{ width: size, height: size, borderColor: 'var(--border-gold)' }} aria-hidden="true">
      <img src={src} alt="" width={size} height={size} />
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
  const { locale, setLocale, t } = useI18n()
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

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const toggleLocale = () => setLocale(locale === 'es' ? 'en' : 'es')

  return (
    <div className="obey-page">
      <header className="obey-header">
        <div className="obey-header-inner">
          <Link href="/" className="obey-brand">
            <ObeyMark avatarUrl={health?.avatarUrl} />
            <span className="obey-brand-text">
              <span className="obey-brand-title">OBEY YOUR MASTER</span>
              <span className="obey-brand-sub">
                <span className={health?.ready ? 'obey-dot-live' : 'obey-dot-warn'} aria-hidden="true" />
                {health ? (health.ready ? t('bot.online') : t('bot.booting')) : t('bot.console')}
              </span>
            </span>
          </Link>

          <nav className="obey-nav" aria-label={locale === 'en' ? 'Primary navigation' : 'Navegación principal'}>
            <Link href="/" className="obey-nav-link" aria-current={active === 'home' ? 'page' : undefined}>
              {t('nav.home')}
            </Link>
            <Link href="/commands/" className="obey-nav-link" aria-current={active === 'commands' ? 'page' : undefined}>
              {t('nav.commands')}
            </Link>
            <Link href="/status/" className="obey-nav-link" aria-current={active === 'status' ? 'page' : undefined}>
              {t('nav.status')}
            </Link>
            <a href="/panel/" className="obey-nav-link">
              {t('nav.panel')}
            </a>
          </nav>

          <div className="obey-header-actions">
            <button
              type="button"
              className="ph-locale-btn"
              onClick={toggleLocale}
              aria-label={`${t('lang.label')}: ${locale.toUpperCase()}`}
              title={t('lang.label')}
            >
              <Globe size={13} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>
            <a href="/panel/" className="ph-btn ph-btn-secondary ph-btn-sm">
              <LayoutDashboard size={14} aria-hidden="true" />
              {t('nav.openPanel')}
            </a>
            <a href={INVITE_URL} target="_blank" rel="noreferrer" className="ph-btn ph-btn-discord ph-btn-sm">
              {t('nav.inviteDiscord')}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>

          <button
            type="button"
            className="obey-mobile-toggle"
            aria-label={menuOpen ? (locale === 'en' ? 'Close navigation menu' : 'Cerrar menú') : (locale === 'en' ? 'Open navigation menu' : 'Abrir menú')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(v => !v)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>

        <div className={`obey-mobile-drawer${menuOpen ? ' open' : ''}`}>
          <Link href="/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Home size={15} aria-hidden="true" /> {t('nav.home')}
            </span>
          </Link>
          <Link href="/commands/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={15} aria-hidden="true" /> {t('nav.commands')}
            </span>
          </Link>
          <Link href="/status/" className="obey-nav-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Activity size={15} aria-hidden="true" /> {t('nav.status')}
            </span>
          </Link>
          <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
            <button type="button" className="ph-locale-btn" onClick={toggleLocale}>
              <Globe size={13} aria-hidden="true" />
              <span>{locale === 'es' ? 'ES -> EN' : 'EN -> ES'}</span>
            </button>
          </div>
          <a href="/panel/" className="ph-btn ph-btn-secondary ph-btn-md">
            <LayoutDashboard size={15} aria-hidden="true" /> {t('nav.panel')}
          </a>
          <a href={INVITE_URL} target="_blank" rel="noreferrer" className="ph-btn ph-btn-discord ph-btn-md">
            {t('nav.inviteDiscord')} <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </header>

      <div className="obey-main">{children}</div>

      <footer className="obey-footer">
        <div className="obey-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ObeyMark avatarUrl={health?.avatarUrl} size={32} />
            <span>
              <strong style={{ color: 'var(--text)' }}>OBEY YOUR MASTER</strong> ·{' '}
              {locale === 'en' ? 'Discord bot & Control Center' : 'Bot de Discord y consola web'}
            </span>
          </div>
          <div className="obey-footer-links">
            <Link href="/commands/">{t('nav.commands')}</Link>
            <Link href="/status/">{t('nav.status')}</Link>
            <a href="/panel/">{t('nav.openPanel')}</a>
            <a href="/privacy.html">{t('nav.privacy')}</a>
            <a href="/terms.html">{t('nav.terms')}</a>
            <a href="https://discord.gg/QJeavgKU" target="_blank" rel="noreferrer">{t('nav.support')}</a>
            <a href="https://github.com/SebasLoadJs/OBEY-YOUR-MASTER" target="_blank" rel="noreferrer">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
