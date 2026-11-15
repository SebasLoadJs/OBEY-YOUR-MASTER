'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Blocks,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Music2,
  Radio,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { cachedRequest, setPanelCache } from '../lib/panel-cache'
import { imageURL, type Guild, type PanelContext } from '../lib/player-state'
import { useMusic } from '../lib/use-music'
import { CommandPalette, type PaletteItem } from './command-palette'
import { MusicPanel, PlayerDock, type MusicSession } from './music'
import { WelcomeEditor } from './welcome'
import { SettingsPanel } from './settings'
import { NavigationConfirm } from './navigation-confirm'
import { LibraryPanel } from './library'
import { MusicWorkspace } from './player'
import { NodesPanel } from './nodes'
import { CardsPanel } from './cards'
import { BuilderPanel } from './builder'
import { StatsPanel } from './stats'
import { HelpPanel } from './help'
import { INVITE_URL, ObeyMark, type PublicHealthSnapshot } from './public-shell'
import { Button, EmptyState, ErrorBanner, StatusBadge, SwitchControl } from './ui'

type PanelView =
  | 'overview'
  | 'music'
  | 'configuration'
  | 'welcome'
  | 'library'
  | 'nodes'
  | 'cards'
  | 'builder'
  | 'stats'
  | 'help'

type NavGroupId = 'general' | 'audio' | 'server'

const VALID_VIEWS = new Set<string>([
  'overview',
  'music',
  'configuration',
  'welcome',
  'library',
  'nodes',
  'cards',
  'builder',
  'stats',
  'help',
])

const VIEW_ICONS: Record<PanelView, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  stats: BarChart3,
  help: HelpCircle,
  music: Music2,
  library: Library,
  nodes: Radio,
  configuration: Sliders,
  welcome: UserPlus,
  cards: ImageIcon,
  builder: Blocks,
}

type OverviewSettingsPayload = {
  prefix?: string
  language?: string
  defaultVolume?: number
  autoplay?: boolean
  defaultEqualizer?: string
  musicDefaultsRevision?: string
  musicChannel?: string | null
  birthdayChannel?: string | null
  welcomeChannel?: string | null
  leave?: { channel?: string | null; msg?: string | null }
  mute?: { roleId?: string | null }
  automeme?: string
  antispam?: { enabled?: number | boolean }
  antilink?: { enabled?: number | boolean }
  anticaps?: { enabled?: number | boolean }
  antidiscord?: { enabled?: boolean; mute_amount?: number }
  antimention?: { enabled?: boolean; limit?: number }
  antiselfbot?: { enabled?: boolean }
  autowarn?: {
    antispam?: boolean
    antilinks?: boolean
    anticaps?: boolean
    antidiscord?: boolean
    antimention?: boolean
    antiselfbot?: boolean
  }
}

type OverviewApiPayload = {
  settings?: OverviewSettingsPayload
  channels?: Array<{ id: string; name: string }>
  logsConfiguration?: { values?: { defaultChannel?: string } }
}

type NodesSummaryPayload = {
  activeNodeId?: string | null
  selectedNodeId?: string | null
  nodes?: Array<{ id: string; name?: string; active?: boolean; connected?: boolean; ping?: number | null; players?: number }>
}

type StatsSummaryPayload = {
  guild?: {
    memberCount?: number
    onlineCount?: number
    idleCount?: number
    dndCount?: number
    offlineCount?: number
    warnCount?: number
    ticketCount?: number
  }
}

type QuickSnapshot = {
  prefix: string
  language: string
  defaultVolume: number
  autoplay: boolean
  defaultEqualizer: string
  musicDefaultsRevision: string
  automodActive: number
  antiSpam: boolean
  antiDiscord: boolean
  antiLinks: boolean
  welcomeChannelName: string | null
  logsConfigured: boolean
  activeNode: string | null
  activeNodePing: number | null
  onlineMembers: number | null
  idleMembers: number
  dndMembers: number
  offlineMembers: number
  memberCount: number | null
  warnCount: number | null
  ticketCount: number | null
}

export function Dashboard() {
  const { locale, setLocale, t, formatNumber } = useI18n()
  const [context, setContext] = useState<PanelContext | null>(null)
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [guildQuery, setGuildQuery] = useState('')
  const [guildMenuOpen, setGuildMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<NavGroupId, boolean>>({
    general: true,
    audio: true,
    server: true,
  })
  const [failure, setFailure] = useState<'session' | 'network' | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<PanelView>('overview')
  const [playerTab, setPlayerTab] = useState<'queue' | 'lyrics' | 'search'>('queue')
  const [editorState, setEditorState] = useState({ dirty: false, pending: false })
  const [intent, setIntent] = useState<{ id: string; view: PanelView } | null>(null)
  const switcherRef = useRef<HTMLDivElement>(null)

  const music = useMusic(selected || '', context?.csrfToken || '')

  const navGroups = useMemo(
    () => [
      {
        id: 'general' as NavGroupId,
        title: t('cat.general'),
        items: [
          { id: 'overview' as PanelView, label: t('view.overview'), icon: LayoutDashboard },
          { id: 'stats' as PanelView, label: t('view.stats'), icon: BarChart3 },
          { id: 'help' as PanelView, label: t('view.help'), icon: HelpCircle },
        ],
      },
      {
        id: 'audio' as NavGroupId,
        title: t('cat.music'),
        items: [
          { id: 'music' as PanelView, label: t('view.music'), icon: Music2 },
          { id: 'library' as PanelView, label: t('view.library'), icon: Library },
          { id: 'nodes' as PanelView, label: t('view.nodes'), icon: Radio },
        ],
      },
      {
        id: 'server' as NavGroupId,
        title: t('cat.server'),
        items: [
          { id: 'configuration' as PanelView, label: t('view.configuration'), icon: Sliders },
          { id: 'welcome' as PanelView, label: t('view.welcome'), icon: UserPlus },
          { id: 'cards' as PanelView, label: t('view.cards'), icon: ImageIcon },
          { id: 'builder' as PanelView, label: t('view.builder'), icon: Blocks },
        ],
      },
    ],
    [t]
  )

  const allTabs = useMemo(() => navGroups.flatMap(g => g.items), [navGroups])

  const editingChanged = useCallback(
    (dirty: boolean, pending: boolean) =>
      setEditorState(current => (current.dirty === dirty && current.pending === pending ? current : { dirty, pending })),
    []
  )

  useEffect(() => {
    fetch('/api/public/health')
      .then(r => (r.ok ? r.json() : null))
      .then(d => d && setHealth(d))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(prev => !prev)
      } else if (event.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false)
      }
    }
    window.addEventListener('keydown', onGlobalKey)
    return () => window.removeEventListener('keydown', onGlobalKey)
  }, [mobileNavOpen])

  useEffect(() => {
    if (!guildMenuOpen) return
    const onDown = (event: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setGuildMenuOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuildMenuOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [guildMenuOpen])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort('timeout'), 12000)
    setFailure(null)
    setContext(null)
    request<PanelContext>('/api/panel/context', { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        if (!Array.isArray(data.guilds) || !data.user?.id || typeof data.csrfToken !== 'string') throw new Error('invalid_context')
        const query = new URLSearchParams(window.location.search)
        const requested = query.get('server')
        const page = query.get('view')
        setView(page && VALID_VIEWS.has(page) ? (page as PanelView) : 'overview')
        setContext(data)
        setSelected(requested && data.guilds.some(g => g.id === requested) ? requested : requested ? null : data.guilds[0]?.id || null)
        setUnavailable(!!requested && !data.guilds.some(g => g.id === requested))
      })
      .catch(reason => {
        if (controller.signal.aborted && controller.signal.reason !== 'timeout') return
        setFailure(reason instanceof ApiError && reason.status === 401 ? 'session' : 'network')
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [attempt])

  const verify = useCallback(() => setAttempt(value => value + 1), [])

  const navigate = useCallback((id: string, page: PanelView, musicSubTab?: 'queue' | 'lyrics' | 'search') => {
    setSelected(id)
    setView(page)
    if (musicSubTab) setPlayerTab(musicSubTab)
    setUnavailable(false)
    setGuildMenuOpen(false)
    setMobileNavOpen(false)
    setEditorState({ dirty: false, pending: false })
    setIntent(null)
    const query = new URLSearchParams({ server: id })
    if (page !== 'overview') query.set('view', page)
    window.history.replaceState(null, '', '/panel/?' + query.toString())
  }, [])

  const choose = useCallback(
    (id: string, page = view, musicSubTab?: 'queue' | 'lyrics' | 'search') => {
      setMobileNavOpen(false)
      setGuildMenuOpen(false)
      if (!context?.guilds.some(guild => guild.id === id) || editorState.pending) return
      if (id === selected && page === view) {
        if (musicSubTab) setPlayerTab(musicSubTab)
        return
      }
      if (editorState.dirty) setIntent({ id, view: page })
      else navigate(id, page, musicSubTab)
    },
    [context, editorState.dirty, editorState.pending, navigate, selected, view]
  )

  const toggleGroup = (groupId: NavGroupId) => {
    setOpenGroups(curr => ({ ...curr, [groupId]: !curr[groupId] }))
  }

  const filteredGuilds = useMemo(() => {
    if (!context) return []
    const q = guildQuery.trim().toLowerCase()
    if (!q) return context.guilds
    return context.guilds.filter(g => g.name.toLowerCase().includes(q))
  }, [context, guildQuery])

  const paletteItems = useMemo<PaletteItem[]>(() => {
    if (!selected) return []
    const viewItems: PaletteItem[] = allTabs.map(tab => ({
      id: `view:${tab.id}`,
      group: 'views',
      title: tab.label,
      subtitle: locale === 'en' ? 'Open panel module' : 'Abrir módulo del panel',
      onSelect: () => choose(selected, tab.id),
    }))
    const actionItems: PaletteItem[] = [
      {
        id: 'act:commands',
        group: 'actions',
        title: locale === 'en' ? 'Open public command catalog' : 'Abrir catálogo público de comandos',
        subtitle: '/commands/',
        onSelect: () => window.location.assign('/commands/'),
      },
      {
        id: 'act:status',
        group: 'actions',
        title: locale === 'en' ? 'View live NyxLink & Discord telemetry' : 'Ver telemetría NyxLink y Discord',
        subtitle: '/status/',
        onSelect: () => window.location.assign('/status/'),
      },
    ]
    return [...viewItems, ...actionItems]
  }, [allTabs, choose, locale, selected])

  if (failure) {
    return (
      <main className="center-state obey-aura-bg">
        <div className="ph-error-card">
          <ObeyMark avatarUrl={health?.avatarUrl} size={48} />
          <h1>
            {failure === 'session'
              ? locale === 'en'
                ? 'Sign in to OBEY'
                : 'Inicia sesión en OBEY'
              : locale === 'en'
                ? 'Could not load your servers'
                : 'No pude cargar tus servidores'}
          </h1>
          <p>
            {failure === 'session'
              ? locale === 'en'
                ? 'Your Discord session expired or is not active yet. Connect your account to open the Control Center.'
                : 'Tu sesión de Discord expiró o aún no está activa. Conecta tu cuenta para abrir el Control Center.'
              : locale === 'en'
                ? 'Connection temporarily unavailable. Your server configuration remains intact.'
                : 'Conexión temporalmente no disponible. Tu configuración permanece intacta.'}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {failure === 'session' ? (
              <a className="ph-btn ph-btn-discord ph-btn-md" href="/login?returnTo=%2Fpanel">
                {locale === 'en' ? 'Sign in with Discord' : 'Entrar con Discord'}
              </a>
            ) : (
              <Button variant="primary" onClick={verify}>
                {t('state.retry')}
              </Button>
            )}
            <a className="ph-btn ph-btn-secondary ph-btn-md" href="/">
              {t('nav.home')}
            </a>
          </div>
        </div>
      </main>
    )
  }

  if (!context) {
    return (
      <main className="center-state obey-aura-bg" aria-busy="true">
        <ObeyMark avatarUrl={health?.avatarUrl} size={48} />
        <h1>{locale === 'en' ? 'Preparing Control Center' : 'Cargando tu espacio'}</h1>
        <p role="status">
          {locale === 'en' ? 'Syncing with Discord and loading your servers…' : 'Conectando con Discord y preparando tus servidores…'}
        </p>
      </main>
    )
  }

  const guild = context.guilds.find(item => item.id === selected)
  const activeTab = allTabs.find(tItem => tItem.id === view) || allTabs[0]
  const ActiveIcon = activeTab?.icon || VIEW_ICONS[view]

  return (
    <div className="ds-shell">
      <a className="skip-link" href="#main-content">
        {locale === 'en' ? 'Skip to content' : 'Ir al contenido'}
      </a>

      {mobileNavOpen ? (
        <div className="studio-backdrop" aria-hidden="true" onClick={() => setMobileNavOpen(false)} />
      ) : null}

      <aside className={`ds-aside ${mobileNavOpen ? 'open' : ''}`} aria-label={locale === 'en' ? 'Panel navigation' : 'Navegación principal del panel'}>
        <nav className="ds-rail" aria-label={locale === 'en' ? 'Servers' : 'Servidores'}>
          <a href="/" className="ds-rail-item" title="OBEY YOUR MASTER" aria-label={t('error.backHome')}>
            <img src={health?.avatarUrl || '/wild-joker.png'} alt="Wild Joker" />
          </a>

          <div className="ds-rail-sep" />

          {context.guilds.map(item => {
            const isSel = item.id === selected
            return (
              <button
                key={item.id}
                type="button"
                className={`ds-rail-item ${isSel ? 'active' : ''}`}
                title={item.name}
                aria-label={item.name}
                aria-current={isSel ? 'true' : undefined}
                disabled={editorState.pending}
                onClick={() => choose(item.id)}
              >
                {imageURL(item.iconUrl) ? (
                  <img src={item.iconUrl!} alt={item.name} referrerPolicy="no-referrer" />
                ) : (
                  item.name.slice(0, 2).toUpperCase()
                )}
              </button>
            )
          })}
        </nav>

        <div className="ds-drawer">
          <div style={{ position: 'relative' }} ref={switcherRef}>
            <button
              type="button"
              className="ds-guild-head"
              aria-expanded={guildMenuOpen}
              onClick={() => setGuildMenuOpen(prev => !prev)}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {guild ? guild.name : locale === 'en' ? 'Select server' : 'Elegir servidor'}
                </strong>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)' }}>
                  {guild?.memberCount != null
                    ? `${formatNumber(guild.memberCount)} ${locale === 'en' ? 'members' : 'miembros'}`
                    : `${context.guilds.length} ${locale === 'en' ? 'servers' : 'servidores'}`}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  style={{
                    color: 'var(--muted)',
                    transform: guildMenuOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform .14s ease',
                  }}
                />
                {mobileNavOpen ? (
                  <X
                    size={16}
                    aria-hidden="true"
                    style={{ marginLeft: 4, color: 'var(--muted)' }}
                    onClick={e => {
                      e.stopPropagation()
                      setMobileNavOpen(false)
                    }}
                  />
                ) : null}
              </div>
            </button>

            <AnimatePresence>
              {guildMenuOpen ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className="studio-switcher-menu"
                  style={{ left: 6, right: 6 }}
                  role="listbox"
                  aria-label={locale === 'en' ? 'Filter server' : 'Buscar servidor'}
                >
                  <div style={{ position: 'relative', marginBottom: 6 }}>
                    <Search size={13} aria-hidden="true" style={{ position: 'absolute', left: 9, top: 10, color: 'var(--muted)' }} />
                    <input
                      type="search"
                      className="sidebar-search"
                      style={{ paddingLeft: 28, marginBottom: 0, fontSize: 12.5 }}
                      placeholder={locale === 'en' ? 'Filter server…' : 'Filtrar servidor…'}
                      value={guildQuery}
                      onChange={e => setGuildQuery(e.target.value)}
                    />
                  </div>
                  <div className="studio-switcher-list">
                    {filteredGuilds.map(item => {
                      const isSel = item.id === selected
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isSel}
                          disabled={editorState.pending}
                          className={isSel ? 'selected' : ''}
                          onClick={() => choose(item.id)}
                        >
                          <ServerAvatar guild={item} size={24} />
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                            {item.name}
                          </span>
                          {isSel ? <Check size={13} aria-hidden="true" style={{ color: 'var(--accent)', flex: 'none' }} /> : null}
                        </button>
                      )
                    })}
                    {filteredGuilds.length === 0 ? (
                      <p style={{ padding: '8px 10px', fontSize: 12, color: 'var(--muted)', margin: 0 }}>{t('cmdk.empty')}</p>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <nav className="ds-nav-scroll" aria-label={t('cmdk.views')}>
            {navGroups.map(group => {
              const isOpen = openGroups[group.id]
              return (
                <div key={group.id}>
                  <button
                    type="button"
                    className="ds-cat-btn"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.id)}
                  >
                    <span>{group.title}</span>
                    {isOpen ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                  </button>

                  {isOpen ? (
                    <div className="ds-cat-items">
                      {group.items.map(item => {
                        const Icon = item.icon
                        const isActive = view === item.id
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!guild || editorState.pending}
                            aria-current={isActive ? 'page' : undefined}
                            className={`ds-nav-item ${isActive ? 'active' : ''}`}
                            onClick={() => guild && choose(guild.id, item.id)}
                          >
                            <Icon size={15} aria-hidden="true" />
                            <span>{item.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </nav>

          <div className="ds-user-dock">
            {imageURL(context.user.avatarUrl) ? (
              <img src={context.user.avatarUrl!} alt="" width={30} height={30} style={{ width: 30, height: 30, borderRadius: '50%', flex: 'none' }} />
            ) : (
              <span className="account-avatar" style={{ width: 30, height: 30, fontSize: 12 }}>{context.user.name.slice(0, 1).toUpperCase()}</span>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: 'block', fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {context.user.name}
              </strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: 'var(--muted)' }}>
                <span className="obey-dot-live" aria-hidden="true" /> {t('state.connected')}
              </span>
            </div>
            <a href="/commands/" className="studio-logout-icon" title={t('nav.commands')} aria-label={t('nav.commands')}>
              <Terminal size={14} aria-hidden="true" />
            </a>
            <form action="/logout" method="post" style={{ margin: 0 }}>
              <input type="hidden" name="_csrf" value={context.csrfToken} />
              <button
                type="submit"
                className="studio-logout-icon"
                title={locale === 'en' ? 'Sign out' : 'Cerrar sesión'}
                aria-label={locale === 'en' ? 'Sign out' : 'Cerrar sesión'}
              >
                <LogOut size={14} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="ds-main">
        <header className="ds-topbar">
          <div className="ds-topbar-left">
            <button
              type="button"
              className="studio-menu-btn"
              aria-label={locale === 'en' ? 'Open navigation' : 'Abrir navegación'}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={17} aria-hidden="true" />
            </button>
            {guild ? (
              <div className="ds-topbar-crumb">
                <span className="studio-crumb-guild">{guild.name}</span>
                <span className="studio-crumb-sep" aria-hidden="true">/</span>
                <span className="studio-view-label">
                  <ActiveIcon size={14} aria-hidden="true" style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  <span>{activeTab?.label}</span>
                </span>
              </div>
            ) : (
              <span className="studio-view-label">OBEY Control Center</span>
            )}
          </div>

          <div className="ds-topbar-right">
            <button
              type="button"
              className="ph-btn ph-btn-secondary ph-btn-sm"
              onClick={() => setPaletteOpen(true)}
              aria-label={t('cmdk.open')}
              title={`${t('cmdk.open')} (Ctrl+K)`}
            >
              <Command size={13} aria-hidden="true" />
              <span className="studio-live-badge">{t('cmdk.open')}</span>
              <kbd className="ph-kbd">⌘K</kbd>
            </button>

            <button
              type="button"
              className="ph-locale-btn"
              onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
              aria-label={`${t('lang.label')}: ${locale.toUpperCase()}`}
              title={t('lang.label')}
            >
              <Globe size={13} aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <a href="/status/" className="ph-btn ph-btn-ghost ph-btn-sm studio-live-badge">
              <span className={health?.ready !== false ? 'obey-dot-live' : 'obey-dot-warn'} aria-hidden="true" />
              {t('nav.status')}
            </a>

            {guild ? (
              <Button
                size="sm"
                variant={view === 'music' ? 'secondary' : 'primary'}
                className="studio-top-cta"
                onClick={() => choose(guild.id, view === 'music' ? 'configuration' : 'music')}
                aria-label={view === 'music' ? t('view.configuration') : t('view.music')}
              >
                {view === 'music' ? (
                  <>
                    <Sliders size={13} aria-hidden="true" />
                    <span className="ph-cta-label">{t('view.configuration')}</span>
                  </>
                ) : (
                  <>
                    <Music2 size={13} aria-hidden="true" />
                    <span className="ph-cta-label">{t('view.music')}</span>
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </header>

        <main id="main-content" className="ds-content" tabIndex={-1}>
          {!context.guilds.length ? (
            <EmptyState
              jokerBadge="/brand/badges/obey_badge_crown.png"
              title={locale === 'en' ? 'No administrable servers found' : 'Sin servidores administrables'}
              description={
                locale === 'en'
                  ? 'Invite OBEY YOUR MASTER to a Discord server where you have Manage Server or Administrator permissions.'
                  : 'Añade OBEY YOUR MASTER a un servidor donde tengas permisos de administración o gestión del servidor.'
              }
              action={
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <a className="ph-btn ph-btn-discord ph-btn-md" href={INVITE_URL} target="_blank" rel="noreferrer">
                    {t('nav.inviteDiscord')}
                  </a>
                  <a className="ph-btn ph-btn-secondary ph-btn-md" href="/">
                    {t('error.backHome')}
                  </a>
                </div>
              }
            />
          ) : !guild ? (
            <EmptyState
              jokerBadge="/brand/badges/obey_badge_gem.png"
              title={unavailable ? (locale === 'en' ? 'Server unavailable' : 'Servidor no disponible') : locale === 'en' ? 'Select a server' : 'Selecciona un servidor'}
              description={
                locale === 'en' ? 'Pick one of your servers on the left rail to begin.' : 'Elige un servidor en la columna izquierda para comenzar.'
              }
            />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${guild.id}:${view}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
              >
                {view === 'overview' ? (
                  <OverviewHub
                    guild={guild}
                    csrfToken={context.csrfToken}
                    music={music}
                    verify={verify}
                    open={(page, tab) => choose(guild.id, page, tab)}
                  />
                ) : view === 'music' ? (
                  <MusicWorkspace
                    key={guild.id}
                    guild={guild}
                    csrfToken={context.csrfToken}
                    session={music}
                    initialTab={playerTab}
                    openLibrary={() => choose(guild.id, 'library')}
                    verify={verify}
                  />
                ) : view === 'nodes' ? (
                  <NodesPanel key={guild.id} guild={guild} csrfToken={context.csrfToken} />
                ) : view === 'cards' ? (
                  <CardsPanel key={guild.id} guild={guild} csrfToken={context.csrfToken} />
                ) : view === 'builder' ? (
                  <BuilderPanel key={guild.id} guild={guild} csrfToken={context.csrfToken} />
                ) : view === 'stats' ? (
                  <StatsPanel key={guild.id} guild={guild} />
                ) : view === 'help' ? (
                  <HelpPanel key={guild.id} guild={guild} />
                ) : view === 'configuration' ? (
                  <SettingsPanel
                    key={guild.id}
                    guild={guild}
                    csrfToken={context.csrfToken}
                    openWelcome={() => choose(guild.id, 'welcome')}
                  />
                ) : view === 'library' ? (
                  <LibraryPanel
                    key={guild.id}
                    userId={context.user.id}
                    guild={guild}
                    csrfToken={context.csrfToken}
                    verify={verify}
                    onEditingChange={editingChanged}
                  />
                ) : (
                  <WelcomeEditor
                    key={guild.id}
                    guildId={guild.id}
                    csrfToken={context.csrfToken}
                    verify={verify}
                    onEditingChange={editingChanged}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {guild && view !== 'music' ? (
          <PlayerDock
            guild={guild}
            music={music}
            openMusic={tab => choose(guild.id, 'music', tab)}
            openLibrary={() => choose(guild.id, 'library')}
          />
        ) : null}
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        guilds={context.guilds}
        activeGuildId={selected || ''}
        items={paletteItems}
        onSelectGuild={id => choose(id)}
      />

      {intent && <NavigationConfirm cancel={() => setIntent(null)} proceed={() => navigate(intent.id, intent.view)} />}
    </div>
  )
}

function buildOverviewSnapshot(
  ov: OverviewApiPayload | null,
  nd: NodesSummaryPayload | null,
  st: StatsSummaryPayload | null,
  guildMemberCount: number | null
): QuickSnapshot {
  const s = ov?.settings || {}
  const flag = (obj?: { enabled?: number | boolean }, warnFlag?: boolean) => Boolean(obj?.enabled || warnFlag)
  const antiSpam = flag(s.antispam, s.autowarn?.antispam)
  const antiLinks = flag(s.antilink, s.autowarn?.antilinks)
  const antiCaps = flag(s.anticaps, s.autowarn?.anticaps)
  const antiDiscord = flag(s.antidiscord, s.autowarn?.antidiscord)
  const antiMention = flag(s.antimention, s.autowarn?.antimention)
  const antiSelfbot = flag(s.antiselfbot, s.autowarn?.antiselfbot)
  const automodActive = [antiSpam, antiLinks, antiCaps, antiDiscord, antiMention, antiSelfbot, s.automeme === 'enabled'].filter(Boolean).length

  const activeId = nd?.selectedNodeId || nd?.activeNodeId
  const matchedNode = nd?.nodes?.find(n => n.active || n.id === activeId)
  const welcomeChannelObj = s.welcomeChannel ? ov?.channels?.find(c => c.id === s.welcomeChannel) : null
  const logVals = ov?.logsConfiguration?.values

  return {
    prefix: typeof s.prefix === 'string' && s.prefix ? s.prefix : '!',
    language: typeof s.language === 'string' && s.language ? s.language.toUpperCase() : 'ES',
    defaultVolume: typeof s.defaultVolume === 'number' ? s.defaultVolume : 100,
    autoplay: Boolean(s.autoplay),
    defaultEqualizer: s.defaultEqualizer || 'off',
    musicDefaultsRevision: s.musicDefaultsRevision || '',
    automodActive,
    antiSpam,
    antiDiscord,
    antiLinks,
    welcomeChannelName: welcomeChannelObj ? `#${welcomeChannelObj.name}` : null,
    logsConfigured: Boolean(logVals?.defaultChannel),
    activeNode: matchedNode?.name || matchedNode?.id || null,
    activeNodePing: typeof matchedNode?.ping === 'number' ? matchedNode.ping : null,
    onlineMembers: typeof st?.guild?.onlineCount === 'number' ? st.guild.onlineCount : null,
    idleMembers: typeof st?.guild?.idleCount === 'number' ? st.guild.idleCount : 0,
    dndMembers: typeof st?.guild?.dndCount === 'number' ? st.guild.dndCount : 0,
    offlineMembers: typeof st?.guild?.offlineCount === 'number' ? st.guild.offlineCount : 0,
    memberCount: typeof st?.guild?.memberCount === 'number' ? st.guild.memberCount : guildMemberCount,
    warnCount: typeof st?.guild?.warnCount === 'number' ? st.guild.warnCount : null,
    ticketCount: typeof st?.guild?.ticketCount === 'number' ? st.guild.ticketCount : null,
  }
}

function OverviewHub({
  guild,
  csrfToken,
  music,
  verify,
  open,
}: {
  guild: Guild
  csrfToken: string
  music: MusicSession
  verify: () => void
  open: (page: PanelView, tab?: 'queue' | 'lyrics' | 'search') => void
}) {
  const { locale, t, formatNumber } = useI18n()
  const [rawOv, setRawOv] = useState<OverviewApiPayload | null>(null)
  const [rawNd, setRawNd] = useState<NodesSummaryPayload | null>(null)
  const [rawSt, setRawSt] = useState<StatsSummaryPayload | null>(null)
  const [ovError, setOvError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setOvError(false)
    Promise.all([
      cachedRequest<OverviewApiPayload>(`overview:${guild.id}`, `/api/guild/${guild.id}/overview`),
      cachedRequest<NodesSummaryPayload>(`nodes:${guild.id}`, `/api/player/${guild.id}/nodes`).catch(() => null),
      cachedRequest<StatsSummaryPayload>(`stats:${guild.id}`, `/api/guild/${guild.id}/stats`).catch(() => null),
    ])
      .then(([ov, nd, st]) => {
        if (!active) return
        setRawOv(ov)
        setRawNd(nd)
        setRawSt(st)
      })
      .catch(() => {
        if (!active) return
        setOvError(true)
      })
    return () => {
      active = false
    }
  }, [guild.id, reloadKey])

  const snap = useMemo(() => (rawOv || rawNd || rawSt ? buildOverviewSnapshot(rawOv, rawNd, rawSt, guild.memberCount) : null), [rawOv, rawNd, rawSt, guild.memberCount])

  const toggleAutomodField = async (field: 'antiSpam' | 'antiDiscord' | 'antiLinks', label: string) => {
    if (!rawOv?.settings || busyKey) return
    const s = rawOv.settings
    const nextVal = !(
      field === 'antiSpam'
        ? Boolean(s.antispam?.enabled || s.autowarn?.antispam)
        : field === 'antiDiscord'
          ? Boolean(s.antidiscord?.enabled || s.autowarn?.antidiscord)
          : Boolean(s.antilink?.enabled || s.autowarn?.antilinks)
    )
    const body = {
      musicChannel: s.musicChannel || '',
      birthdayChannel: s.birthdayChannel || '',
      leaveChannel: s.leave?.channel && s.leave.channel !== 'nochannel' ? s.leave.channel : '',
      leaveMessage: s.leave?.msg || '',
      muteRole: s.mute?.roleId || '',
      antiSpam: field === 'antiSpam' ? nextVal : Boolean(s.antispam?.enabled || s.autowarn?.antispam),
      antiLinks: field === 'antiLinks' ? nextVal : Boolean(s.antilink?.enabled || s.autowarn?.antilinks),
      antiCaps: Boolean(s.anticaps?.enabled || s.autowarn?.anticaps),
      antiDiscord: field === 'antiDiscord' ? nextVal : Boolean(s.antidiscord?.enabled || s.autowarn?.antidiscord),
      antiDiscordMute: Number(s.antidiscord?.mute_amount || 2),
      antiMention: Boolean(s.antimention?.enabled || s.autowarn?.antimention),
      antiMentionLimit: Number(s.antimention?.limit || 5),
      antiSelfbot: Boolean(s.antiselfbot?.enabled || s.autowarn?.antiselfbot),
      autoMeme: s.automeme === 'enabled',
    }
    setBusyKey(field)
    try {
      await request(`/dashboard/${guild.id}`, { method: 'POST', csrfToken, body })
      const updatedOv: OverviewApiPayload = {
        ...rawOv,
        settings: {
          ...s,
          ...(field === 'antiSpam' ? { antispam: { ...s.antispam, enabled: nextVal ? 1 : 0 }, autowarn: { ...s.autowarn, antispam: nextVal } } : {}),
          ...(field === 'antiDiscord' ? { antidiscord: { ...s.antidiscord, enabled: nextVal }, autowarn: { ...s.autowarn, antidiscord: nextVal } } : {}),
          ...(field === 'antiLinks' ? { antilink: { ...s.antilink, enabled: nextVal ? 1 : 0 }, autowarn: { ...s.autowarn, antilinks: nextVal } } : {}),
        },
      }
      setRawOv(updatedOv)
      setPanelCache(`overview:${guild.id}`, updatedOv)
      toast.success(`${label}: ${nextVal ? (locale === 'en' ? 'enabled' : 'activado') : locale === 'en' ? 'disabled' : 'desactivado'}`)
    } catch {
      toast.error(locale === 'en' ? `Could not update ${label}.` : `No se pudo actualizar ${label}.`)
    } finally {
      setBusyKey(null)
    }
  }

  const toggleAutoplayQuick = async () => {
    if (!rawOv?.settings || busyKey) return
    const s = rawOv.settings
    const nextVal = !Boolean(s.autoplay)
    setBusyKey('autoplay')
    try {
      const res = await request<{ defaultVolume: number; autoplay: boolean; defaultEqualizer: string; musicDefaultsRevision: string }>(
        `/dashboard/${guild.id}`,
        {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'musicDefaults',
            defaultVolume: typeof s.defaultVolume === 'number' ? s.defaultVolume : 100,
            autoplay: nextVal,
            defaultEqualizer: s.defaultEqualizer || 'off',
            musicDefaultsRevision: s.musicDefaultsRevision || '',
          },
        }
      )
      const updatedOv: OverviewApiPayload = {
        ...rawOv,
        settings: {
          ...s,
          defaultVolume: res.defaultVolume,
          autoplay: res.autoplay,
          defaultEqualizer: res.defaultEqualizer,
          musicDefaultsRevision: res.musicDefaultsRevision,
        },
      }
      setRawOv(updatedOv)
      setPanelCache(`overview:${guild.id}`, updatedOv)
      toast.success(`Autoplay ${res.autoplay ? (locale === 'en' ? 'enabled' : 'activado') : locale === 'en' ? 'disabled' : 'desactivado'}`)
    } catch {
      toast.error(locale === 'en' ? 'Music defaults changed remotely; check Settings.' : 'Los ajustes de música cambiaron; revisa Ajustes.')
    } finally {
      setBusyKey(null)
    }
  }

  const totalMembers = Math.max(1, snap?.memberCount || guild.memberCount || 1)
  const onlinePct = ((snap?.onlineMembers || 0) / totalMembers) * 100
  const idlePct = ((snap?.idleMembers || 0) / totalMembers) * 100
  const dndPct = ((snap?.dndMembers || 0) / totalMembers) * 100

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="ln-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <ServerAvatar guild={guild} size={46} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>{guild.name}</h1>
              <StatusBadge tone="cobalt" dot>
                {snap?.activeNode || 'NyxLink'}
              </StatusBadge>
            </div>
            <p style={{ marginTop: 3, fontSize: 13, color: 'var(--muted)' }}>
              {snap?.memberCount != null ? `${formatNumber(snap.memberCount)} ${locale === 'en' ? 'members' : 'miembros'}` : 'Discord'}
              {snap?.onlineMembers != null ? ` · ${formatNumber(snap.onlineMembers)} ${locale === 'en' ? 'online' : 'en línea'}` : ''}
              {snap?.activeNodePing != null ? ` · ${snap.activeNodePing} ms` : ''}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => open('help')}>
            <HelpCircle size={14} aria-hidden="true" /> {t('nav.commands')} (<code className="ph-mono">{snap?.prefix || '!'}</code>)
          </Button>
          <Button variant="primary" onClick={() => open('music')}>
            <Music2 size={14} aria-hidden="true" /> {t('view.music')}
          </Button>
        </div>
      </header>

      {ovError ? (
        <ErrorBanner
          message={locale === 'en' ? 'Could not sync guild overview settings.' : 'No se pudieron sincronizar los ajustes del servidor.'}
          onRetry={() => setReloadKey(k => k + 1)}
          retryLabel={t('state.retry')}
        />
      ) : null}

      <section className="ln-metrics" aria-label={locale === 'en' ? 'Server indicators' : 'Indicadores del servidor'}>
        <button type="button" className="ln-metric" onClick={() => open('configuration')}>
          <span className="ln-metric-label">
            <Terminal size={13} aria-hidden="true" /> {locale === 'en' ? 'Prefix & Locale' : 'Prefijo & Idioma'}
          </span>
          <strong className="ln-metric-value ph-mono">
            {snap?.prefix || '!'} · {snap?.language || 'ES'}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {locale === 'en' ? 'Default volume' : 'Volumen base'} {snap?.defaultVolume ?? 100}%
          </span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('configuration')}>
          <span className="ln-metric-label">
            <Shield size={13} aria-hidden="true" /> AutoMod
          </span>
          <strong className="ln-metric-value ph-mono">{snap ? `${snap.automodActive} / 7` : '—'}</strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{locale === 'en' ? 'Active shields' : 'Escudos activos'}</span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('nodes')}>
          <span className="ln-metric-label">
            <Radio size={13} aria-hidden="true" /> Audio NyxLink
          </span>
          <strong className="ln-metric-value" style={{ fontSize: 16 }}>
            {snap?.activeNode || (locale === 'en' ? 'Auto' : 'Automático')}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {snap?.activeNodePing != null ? `${snap.activeNodePing} ms` : locale === 'en' ? 'Live cluster' : 'Clúster en vivo'}
          </span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('stats')}>
          <span className="ln-metric-label">
            <Users size={13} aria-hidden="true" /> {locale === 'en' ? 'Activity' : 'Actividad'}
          </span>
          <strong className="ln-metric-value ph-mono">
            {snap?.memberCount != null ? formatNumber(snap.memberCount) : '—'}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {snap?.warnCount != null
              ? `${snap.warnCount} ${locale === 'en' ? 'warnings' : 'avisos'} · ${snap.ticketCount ?? 0} tickets`
              : t('view.stats')}
          </span>
        </button>
      </section>

      <div className="ln-split">
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <section className="ln-panel" style={{ padding: '4px 16px' }} aria-label={locale === 'en' ? 'Quick module controls' : 'Control rápido de módulos'}>
            <div className="ln-panel-head" style={{ padding: '12px 0' }}>
              <strong style={{ fontSize: 14 }}>{locale === 'en' ? 'Modules & automation' : 'Módulos y automatización'}</strong>
              <button
                type="button"
                className="text-button"
                style={{ minHeight: 24, padding: 0, fontSize: 12.5, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => open('configuration')}
              >
                {locale === 'en' ? 'Advanced settings' : 'Configuración avanzada'} <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>

            <SwitchControl
              id="ov-antispam"
              label={locale === 'en' ? 'Anti-Spam Shield' : 'Escudo Anti-Spam'}
              description={locale === 'en' ? 'Detects and throttles repeated message bursts.' : 'Detecta y frena ráfagas de mensajes repetidos.'}
              checked={Boolean(snap?.antiSpam)}
              disabled={!snap || busyKey === 'antiSpam'}
              onChange={() => toggleAutomodField('antiSpam', 'Anti-Spam')}
            />

            <SwitchControl
              id="ov-antidiscord"
              label={locale === 'en' ? 'Anti-Invites' : 'Anti-Invites'}
              description={locale === 'en' ? 'Blocks external Discord server invite links.' : 'Bloquea enlaces de invitación a otros servidores.'}
              checked={Boolean(snap?.antiDiscord)}
              disabled={!snap || busyKey === 'antiDiscord'}
              onChange={() => toggleAutomodField('antiDiscord', 'Anti-Invites')}
            />

            <SwitchControl
              id="ov-antilinks"
              label={locale === 'en' ? 'Link Filter' : 'Filtro de Enlaces'}
              description={locale === 'en' ? 'Removes unauthorized external URLs.' : 'Elimina URLs externas no autorizadas.'}
              checked={Boolean(snap?.antiLinks)}
              disabled={!snap || busyKey === 'antiLinks'}
              onChange={() => toggleAutomodField('antiLinks', 'Filtro de Enlaces')}
            />

            <SwitchControl
              id="ov-autoplay"
              label={locale === 'en' ? 'Music Autoplay' : 'Autoplay Musical'}
              description={locale === 'en' ? 'Continues with related tracks when queue finishes.' : 'Continúa con pistas similares al terminar la cola.'}
              checked={Boolean(snap?.autoplay)}
              disabled={!snap || busyKey === 'autoplay'}
              onChange={toggleAutoplayQuick}
            />

            <div className="ln-row" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>{t('view.welcome')}</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {snap?.welcomeChannelName
                    ? `${locale === 'en' ? 'Publishing in' : 'Publicando en'} ${snap.welcomeChannelName}`
                    : locale === 'en'
                      ? 'Assign a channel and welcome canvas.'
                      : 'Asigna un canal y mensaje de entrada.'}
                </span>
              </div>
              <Button size="sm" variant="secondary" onClick={() => open('welcome')}>
                {locale === 'en' ? 'Edit' : 'Editar'}
              </Button>
            </div>

            <div className="ln-row" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>{locale === 'en' ? 'Audit Logs' : 'Logs y auditoría'}</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {snap?.logsConfigured
                    ? locale === 'en'
                      ? 'Active recording in Discord'
                      : 'Registro activo en Discord'
                    : locale === 'en'
                      ? 'No primary log channel set'
                      : 'Sin canal principal configurado'}
                </span>
              </div>
              <Button size="sm" variant="secondary" onClick={() => open('configuration')}>
                {locale === 'en' ? 'Configure' : 'Ajustar'}
              </Button>
            </div>
          </section>

          <section className="ln-panel" style={{ padding: 16, display: 'grid', gap: 10 }} aria-label={locale === 'en' ? 'Member presence' : 'Presencia de miembros'}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Activity size={14} aria-hidden="true" style={{ color: 'var(--accent)' }} /> {locale === 'en' ? 'Member presence' : 'Presencia de miembros'}
              </span>
              <button
                type="button"
                className="text-button"
                style={{ minHeight: 22, padding: 0, fontSize: 12, color: 'var(--muted)' }}
                onClick={() => open('stats')}
              >
                {t('view.stats')} →
              </button>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${onlinePct}%`, background: '#22c55e' }} />
              <div style={{ width: `${idlePct}%`, background: '#f5b942' }} />
              <div style={{ width: `${dndPct}%`, background: '#f43f5e' }} />
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: 'var(--muted)' }} className="ph-mono">
              <span>{locale === 'en' ? 'Online' : 'En línea'}: {snap?.onlineMembers ?? '—'}</span>
              <span>{locale === 'en' ? 'Idle' : 'Ausente'}: {snap?.idleMembers ?? 0}</span>
              <span>{locale === 'en' ? 'DND' : 'No molestar'}: {snap?.dndMembers ?? 0}</span>
              <span>{locale === 'en' ? 'Offline' : 'Desconectados'}: {snap?.offlineMembers ?? 0}</span>
            </div>
          </section>
        </div>

        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <MusicPanel
            guild={guild}
            csrfToken={csrfToken}
            session={music}
            verify={verify}
            openLibrary={() => open('library')}
            openMusic={() => open('music')}
          />

          <section className="ln-joker-card" aria-label={locale === 'en' ? 'Visual identity & architecture' : 'Personalización y arquitectura OBEY'}>
            <img
              src="/brand/badges/obey_badge_crown.png"
              alt="Wild Joker"
              width={60}
              height={60}
              style={{ width: 60, height: 60, borderRadius: 12, objectFit: 'cover', flex: 'none', border: '1px solid var(--border-gold)' }}
            />
            <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 8 }}>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>
                  {locale === 'en' ? 'Canvas V6 Identity & Structure' : 'Identidad Visual V6 & Estructura'}
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {locale === 'en'
                    ? 'Customize welcome/rank cards or plan channels and roles safely.'
                    : 'Personaliza tarjetas de bienvenida o planifica canales y roles sin riesgos.'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" variant="secondary" onClick={() => open('cards')}>
                  {t('view.cards')}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => open('builder')}>
                  {t('view.builder')}
                </Button>
              </div>
            </div>
          </section>

          <section className="ln-panel" style={{ padding: 14, display: 'grid', gap: 8 }} aria-label={locale === 'en' ? 'Discord-native modules' : 'Módulos activos en Discord'}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                <Sparkles size={14} aria-hidden="true" style={{ color: 'var(--gold)' }} />
                {locale === 'en' ? 'Bot-native via Slash Commands' : 'Módulos operados en Discord'}
              </span>
              <StatusBadge tone="gold">Slash V6</StatusBadge>
            </div>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
              {locale === 'en'
                ? 'Rank/XP, Economy, Tickets, Reaction Roles and Giveaways run directly inside Discord without web simulation.'
                : 'Ranking/XP, Economía, Tickets, Reaction Roles y Sorteos operan directamente en Discord mediante comandos slash.'}
            </p>
            <div>
              <a href="/commands/" className="ph-btn ph-btn-ghost ph-btn-sm" style={{ paddingLeft: 0 }}>
                {locale === 'en' ? 'Inspect full command list →' : 'Ver catálogo completo →'}
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function ServerAvatar({ guild, size = 40 }: { guild: Guild; size?: number }) {
  return imageURL(guild.iconUrl) ? (
    <img
      className="server-avatar"
      src={guild.iconUrl!}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: size >= 44 ? 12 : 8 }}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      className="server-avatar"
      aria-hidden="true"
      style={{ width: size, height: size, borderRadius: size >= 44 ? 12 : 8, fontSize: size >= 44 ? 19 : 13 }}
    >
      {guild.name.slice(0, 1).toUpperCase()}
    </span>
  )
}
