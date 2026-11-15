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
import { ApiError, request } from '../lib/api'
import { imageURL, type Guild, type PanelContext } from '../lib/player-state'
import { MusicPanel } from './music'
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
import { ObeyMark, type PublicHealthSnapshot } from './public-shell'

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

type NavGroup = {
  title: string
  items: Array<{ id: PanelView; label: string; icon: typeof LayoutDashboard }>
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [
      { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
      { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
      { id: 'help', label: 'Ayuda y comandos', icon: HelpCircle },
    ],
  },
  {
    title: 'Audio & Música',
    items: [
      { id: 'music', label: 'Reproductor y cola', icon: Music2 },
      { id: 'nodes', label: 'Nodos NyxLink', icon: Radio },
      { id: 'library', label: 'Mi biblioteca', icon: Library },
    ],
  },
  {
    title: 'Servidor & Seguridad',
    items: [
      { id: 'configuration', label: 'Ajustes & AutoMod', icon: Sliders },
      { id: 'welcome', label: 'Bienvenida', icon: UserPlus },
      { id: 'cards', label: 'Tarjetas Canvas', icon: ImageIcon },
      { id: 'builder', label: 'Server Builder', icon: Blocks },
    ],
  },
]

const ALL_TABS = NAV_GROUPS.flatMap(g => g.items)
const VALID_VIEWS = new Set<string>(ALL_TABS.map(t => t.id))

type QuickSnapshot = {
  prefix: string
  language: string
  defaultVolume: number
  automodActive: number
  activeNode: string | null
  onlineMembers: number | null
  memberCount: number | null
  warnCount: number | null
}

export function Dashboard() {
  const [context, setContext] = useState<PanelContext | null>(null)
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [guildQuery, setGuildQuery] = useState('')
  const [guildMenuOpen, setGuildMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [failure, setFailure] = useState<'session' | 'network' | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<PanelView>('overview')
  const [editorState, setEditorState] = useState({ dirty: false, pending: false })
  const [intent, setIntent] = useState<{ id: string; view: PanelView } | null>(null)
  const switcherRef = useRef<HTMLDivElement>(null)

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

  const navigate = (id: string, page: PanelView) => {
    setSelected(id)
    setView(page)
    setUnavailable(false)
    setGuildMenuOpen(false)
    setMobileNavOpen(false)
    setEditorState({ dirty: false, pending: false })
    setIntent(null)
    const query = new URLSearchParams({ server: id })
    if (page !== 'overview') query.set('view', page)
    window.history.replaceState(null, '', '/panel/?' + query.toString())
  }

  const choose = (id: string, page = view) => {
    setMobileNavOpen(false)
    setGuildMenuOpen(false)
    if (!context?.guilds.some(guild => guild.id === id) || editorState.pending || (id === selected && page === view)) return
    if (editorState.dirty) setIntent({ id, view: page })
    else navigate(id, page)
  }

  const filteredGuilds = useMemo(() => {
    if (!context) return []
    const q = guildQuery.trim().toLowerCase()
    if (!q) return context.guilds
    return context.guilds.filter(g => g.name.toLowerCase().includes(q))
  }, [context, guildQuery])

  if (failure) {
    return (
      <main className="center-state obey-aura-bg">
        <ObeyMark avatarUrl={health?.avatarUrl} />
        <h1>{failure === 'session' ? 'Vuelve a entrar a OBEY' : 'No pude verificar tus servidores'}</h1>
        <p>
          {failure === 'session'
            ? 'Tu sesión de Discord terminó o aún no has iniciado sesión. Conecta tu cuenta para abrir la consola.'
            : 'La conexión no está disponible. Tus ajustes siguen guardados.'}
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {failure === 'session' ? (
            <a className="primary" href="/login?returnTo=%2Fpanel">
              Entrar con Discord
            </a>
          ) : (
            <button className="primary" onClick={verify}>
              Volver a intentar
            </button>
          )}
          <a className="secondary" href="/">
            Volver al inicio
          </a>
        </div>
      </main>
    )
  }

  if (!context) {
    return (
      <main className="center-state obey-aura-bg" aria-busy="true">
        <ObeyMark avatarUrl={health?.avatarUrl} />
        <h1>Abriendo tu espacio</h1>
        <p role="status">Verificando tu sesión de Discord y cargando servidores…</p>
      </main>
    )
  }

  const guild = context.guilds.find(item => item.id === selected)
  const activeTab = ALL_TABS.find(t => t.id === view) || ALL_TABS[0]
  const ActiveIcon = activeTab.icon

  return (
    <div className="studio-shell">
      <a className="skip-link" href="#main-content">
        Ir al contenido
      </a>

      {mobileNavOpen ? (
        <div
          className="studio-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      <aside
        className={`studio-sidebar ${mobileNavOpen ? 'open' : ''}`}
        aria-label="Navegación del estudio"
      >
        <div className="studio-sidebar-top">
          <a href="/" className="studio-brand">
            <ObeyMark avatarUrl={health?.avatarUrl} />
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontFamily: "var(--font-display,'Genta',sans-serif)", letterSpacing: '0.07em', fontSize: 15 }}>
                OBEY
              </strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--muted)' }}>
                <span className={health?.ready !== false ? 'obey-dot-live' : 'obey-dot-warn'} />
                Consola Studio
              </span>
            </div>
          </a>
          <button
            type="button"
            className="studio-close-btn"
            aria-label="Cerrar menú"
            onClick={() => setMobileNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        {/* Interactive Server Switcher Dropdown */}
        {context.guilds.length > 0 ? (
          <div className="studio-switcher-wrap" ref={switcherRef}>
            <button
              type="button"
              className="studio-switcher-btn"
              aria-expanded={guildMenuOpen}
              onClick={() => setGuildMenuOpen(prev => !prev)}
            >
              {guild ? <ServerAvatar guild={guild} /> : <span className="server-avatar">?</span>}
              <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {guild ? guild.name : 'Elegir servidor'}
                </strong>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)' }}>
                  {guild?.memberCount != null
                    ? `${new Intl.NumberFormat('es').format(guild.memberCount)} miembros`
                    : `${context.guilds.length} servidores`}
                </span>
              </div>
              <ChevronDown
                size={15}
                style={{
                  color: 'var(--muted)',
                  transform: guildMenuOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform .15s ease',
                  flex: 'none',
                }}
              />
            </button>

            <AnimatePresence>
              {guildMenuOpen ? (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className="studio-switcher-menu"
                  role="listbox"
                  aria-label="Cambiar servidor"
                >
                  {context.guilds.length > 3 ? (
                    <div style={{ position: 'relative', marginBottom: 6 }}>
                      <Search size={13} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
                      <input
                        type="search"
                        className="sidebar-search"
                        style={{ paddingLeft: 30, marginBottom: 0 }}
                        placeholder="Buscar servidor..."
                        value={guildQuery}
                        onChange={e => setGuildQuery(e.target.value)}
                      />
                    </div>
                  ) : null}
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
                          <ServerAvatar guild={item} />
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.name}
                          </span>
                          {isSel ? <Check size={14} style={{ color: 'var(--signal)', flex: 'none' }} /> : null}
                        </button>
                      )
                    })}
                    {filteredGuilds.length === 0 ? (
                      <p style={{ padding: '10px 12px', fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                        Sin coincidencias.
                      </p>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : null}

        {/* Grouped Section Navigation */}
        <nav className="studio-nav" aria-label="Secciones del panel">
          {NAV_GROUPS.map(group => (
            <div key={group.title} className="studio-nav-group">
              <div className="studio-nav-label">{group.title}</div>
              <div className="studio-nav-items">
                {group.items.map(item => {
                  const Icon = item.icon
                  const isActive = view === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!guild || editorState.pending}
                      aria-current={isActive ? 'page' : undefined}
                      className={`studio-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => guild && choose(guild.id, item.id)}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Account + Public Links */}
        <div className="studio-sidebar-foot">
          <div className="studio-public-pills">
            <a href="/">Inicio</a>
            <a href="/commands/">Comandos</a>
            <a href="/status/">Estado</a>
          </div>
          <div className="studio-account-card">
            {imageURL(context.user.avatarUrl) ? (
              <img src={context.user.avatarUrl!} alt="" width={34} height={34} />
            ) : (
              <span className="account-avatar">{context.user.name.slice(0, 1).toUpperCase()}</span>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: 'block', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {context.user.name}
              </strong>
              <span style={{ display: 'block', fontSize: 11, color: 'var(--success)' }}>Sesión Discord</span>
            </div>
            <form action="/logout" method="post" style={{ margin: 0 }}>
              <input type="hidden" name="_csrf" value={context.csrfToken} />
              <button type="submit" className="studio-logout-icon" title="Cerrar sesión" aria-label="Cerrar sesión">
                <LogOut size={15} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="studio-main-wrap">
        <header className="studio-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="studio-menu-btn"
              aria-label="Abrir navegación"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={18} />
            </button>
            {guild ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span className="studio-crumb-guild">{guild.name}</span>
                <span style={{ color: 'var(--muted)' }}>/</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 14 }}>
                  <ActiveIcon size={15} style={{ color: 'var(--signal)' }} />
                  {activeTab.label}
                </span>
              </div>
            ) : (
              <span style={{ fontWeight: 600, fontSize: 14 }}>Panel de control OBEY</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="obey-pill obey-pill-ok studio-live-badge" style={{ padding: '4px 10px', fontSize: 11.5 }}>
              <span className="obey-dot-live" />
              Sin recargas
            </span>
            {guild ? (
              <button
                type="button"
                className="secondary studio-top-cta"
                onClick={() => choose(guild.id, view === 'music' ? 'configuration' : 'music')}
              >
                {view === 'music' ? (
                  <>
                    <Sliders size={14} /> Ajustes
                  </>
                ) : (
                  <>
                    <Music2 size={14} /> Reproductor
                  </>
                )}
              </button>
            ) : null}
          </div>
        </header>

        <main id="main-content" className="studio-content" tabIndex={-1}>
          {!context.guilds.length ? (
            <section className="panel-card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
              <h1>Tu comunidad empieza aquí</h1>
              <p style={{ color: 'var(--muted)', margin: '12px 0 22px' }}>
                No hay servidores con OBEY que puedas administrar con esta cuenta.
              </p>
              <a className="primary" href="/">
                Volver al inicio
              </a>
            </section>
          ) : !guild ? (
            <section className="panel-card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center' }}>
              <h1>{unavailable ? 'Este servidor no está disponible' : 'Elige tu servidor'}</h1>
              <p style={{ color: 'var(--muted)', marginTop: 10 }}>
                Selecciona un servidor en el selector lateral para gestionar música y configuración.
              </p>
            </section>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${guild.id}:${view}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {view === 'overview' ? (
                  <OverviewHub
                    guild={guild}
                    csrfToken={context.csrfToken}
                    verify={verify}
                    open={page => choose(guild.id, page)}
                  />
                ) : view === 'music' ? (
                  <MusicWorkspace
                    key={guild.id}
                    guild={guild}
                    csrfToken={context.csrfToken}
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
      </div>

      {intent && <NavigationConfirm cancel={() => setIntent(null)} proceed={() => navigate(intent.id, intent.view)} />}
    </div>
  )
}

function OverviewHub({
  guild,
  csrfToken,
  verify,
  open,
}: {
  guild: Guild
  csrfToken: string
  verify: () => void
  open: (page: PanelView) => void
}) {
  const [snap, setSnap] = useState<QuickSnapshot | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      request<{ settings?: Record<string, unknown> }>(`/api/guild/${guild.id}/overview`).catch(() => null),
      request<{ activeNodeId?: string | null; selectedNodeId?: string | null; nodes?: Array<{ id: string; name?: string; active?: boolean }> }>(`/api/player/${guild.id}/nodes`).catch(() => null),
      request<{ guild?: { memberCount?: number; onlineCount?: number; warnCount?: number } }>(`/api/guild/${guild.id}/stats`).catch(() => null),
    ]).then(([ov, nd, st]) => {
      if (!active) return
      const s = (ov?.settings || {}) as Record<string, unknown>
      const isEnabled = (val: unknown) => {
        if (typeof val === 'object' && val !== null) return Boolean((val as { enabled?: unknown }).enabled)
        return Boolean(val)
      }
      const automodCount = [
        isEnabled(s.antispam),
        isEnabled(s.antilink),
        isEnabled(s.anticaps),
        isEnabled(s.antidiscord),
        isEnabled(s.antimention),
        isEnabled(s.antiselfbot),
        Boolean(s.automeme),
      ].filter(Boolean).length

      const activeId = nd?.selectedNodeId || nd?.activeNodeId
      const matchedNode = nd?.nodes?.find(n => n.active || n.id === activeId)

      setSnap({
        prefix: typeof s.prefix === 'string' && s.prefix ? s.prefix : '!',
        language: typeof s.language === 'string' && s.language ? s.language.toUpperCase() : 'ES',
        defaultVolume: typeof s.defaultVolume === 'number' ? s.defaultVolume : 100,
        automodActive: automodCount,
        activeNode: matchedNode?.name || matchedNode?.id || null,
        onlineMembers: typeof st?.guild?.onlineCount === 'number' ? st.guild.onlineCount : null,
        memberCount: typeof st?.guild?.memberCount === 'number' ? st.guild.memberCount : guild.memberCount,
        warnCount: typeof st?.guild?.warnCount === 'number' ? st.guild.warnCount : null,
      })
    })
    return () => {
      active = false
    }
  }, [guild.id, guild.memberCount])

  const quickModules: Array<{
    view: PanelView
    title: string
    desc: string
    icon: typeof Sliders
    accent: string
    tint: string
  }> = [
    {
      view: 'configuration',
      title: 'Ajustes & AutoMod',
      desc: 'Prefijo, idioma, canales y 7 filtros de seguridad.',
      icon: Sliders,
      accent: '#ff5c6c',
      tint: 'rgba(255,59,78,0.14)',
    },
    {
      view: 'welcome',
      title: 'Bienvenida',
      desc: 'Edita borradores y vista previa en Discord.',
      icon: UserPlus,
      accent: '#34d399',
      tint: 'rgba(52,211,153,0.14)',
    },
    {
      view: 'cards',
      title: 'Tarjetas Canvas',
      desc: 'Fondos propios y render en alta resolución.',
      icon: ImageIcon,
      accent: '#818cf8',
      tint: 'rgba(88,101,242,0.16)',
    },
    {
      view: 'builder',
      title: 'Server Builder',
      desc: 'Snapshots, roles y arquitectura de canales.',
      icon: Blocks,
      accent: '#fbbf24',
      tint: 'rgba(245,158,11,0.14)',
    },
    {
      view: 'nodes',
      title: 'Nodos NyxLink',
      desc: 'Conmutación de servidor de audio en caliente.',
      icon: Radio,
      accent: '#38bdf8',
      tint: 'rgba(56,189,248,0.14)',
    },
    {
      view: 'stats',
      title: 'Estadísticas',
      desc: 'Presencia en vivo, roles e invitaciones.',
      icon: BarChart3,
      accent: '#c084fc',
      tint: 'rgba(192,132,252,0.14)',
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {/* Server Hero Banner */}
      <section className="studio-hero-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <ServerAvatar guild={guild} large />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 'clamp(22px, 2.4vw, 28px)', margin: 0 }}>{guild.name}</h1>
              <span className="obey-pill obey-pill-signal" style={{ padding: '3px 10px', fontSize: 11.5 }}>
                <Sparkles size={12} /> Estudio en vivo
              </span>
            </div>
            <p style={{ marginTop: 4, color: 'var(--muted)', fontSize: 13.5 }}>
              Gestiona audio NyxLink, seguridad AutoMod, tarjetas Canvas y arquitectura sin recargar la página.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="secondary" style={{ minHeight: 38, fontSize: 13 }} onClick={() => open('help')}>
            <HelpCircle size={14} style={{ marginRight: 6 }} />
            Comandos ({snap?.prefix || '!'})
          </button>
          <button type="button" className="primary" style={{ minHeight: 38, fontSize: 13 }} onClick={() => open('music')}>
            <Music2 size={14} style={{ marginRight: 6 }} />
            Abrir reproductor
          </button>
        </div>
      </section>

      {/* 4 Live KPI Cards */}
      <section className="studio-kpi-grid" aria-label="Indicadores del servidor">
        <button type="button" className="studio-kpi-card" onClick={() => open('configuration')}>
          <span className="studio-kpi-head">
            <Terminal size={14} style={{ color: 'var(--signal)' }} />
            Prefijo & Idioma
          </span>
          <strong className="studio-kpi-val">
            <code className="obey-mono">{snap?.prefix || '!'}</code> · {snap?.language || 'ES'}
          </strong>
          <span className="studio-kpi-sub">Volumen base {snap?.defaultVolume ?? 100}%</span>
        </button>

        <button type="button" className="studio-kpi-card" onClick={() => open('configuration')}>
          <span className="studio-kpi-head">
            <Shield size={14} style={{ color: 'var(--success)' }} />
            Escudos AutoMod
          </span>
          <strong className="studio-kpi-val">{snap ? `${snap.automodActive} / 7` : '—'}</strong>
          <span className="studio-kpi-sub">Protecciones en tiempo real</span>
        </button>

        <button type="button" className="studio-kpi-card" onClick={() => open('nodes')}>
          <span className="studio-kpi-head">
            <Activity size={14} style={{ color: '#38bdf8' }} />
            Nodo NyxLink
          </span>
          <strong className="studio-kpi-val" style={{ fontSize: 17 }}>
            {snap?.activeNode || 'Automático'}
          </strong>
          <span className="studio-kpi-sub">Failover audio Hi-Fi</span>
        </button>

        <button type="button" className="studio-kpi-card" onClick={() => open('stats')}>
          <span className="studio-kpi-head">
            <Users size={14} style={{ color: 'var(--action)' }} />
            Comunidad
          </span>
          <strong className="studio-kpi-val">
            {snap?.memberCount != null ? new Intl.NumberFormat('es').format(snap.memberCount) : '—'}
          </strong>
          <span className="studio-kpi-sub">
            {snap?.onlineMembers != null ? `${snap.onlineMembers} en línea` : 'Ver analítica'}
            {snap?.warnCount != null ? ` · ${snap.warnCount} avisos` : ''}
          </span>
        </button>
      </section>

      {/* Main Split: Player Deck + Quick Action Bento Grid */}
      <div className="workspace-grid">
        <MusicPanel
          key={guild.id}
          guild={guild}
          csrfToken={csrfToken}
          verify={verify}
          openLibrary={() => open('library')}
          openMusic={() => open('music')}
        />

        <section className="panel-card" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 17, margin: 0 }}>Módulos del servidor</h2>
              <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                Cambios instantáneos sin recargar la pestaña.
              </p>
            </div>
            <Globe size={16} style={{ color: 'var(--muted)' }} />
          </div>

          <div className="studio-bento-grid">
            {quickModules.map(mod => {
              const Icon = mod.icon
              return (
                <motion.button
                  key={mod.view}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  className="studio-bento-item"
                  onClick={() => open(mod.view)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        display: 'grid',
                        placeItems: 'center',
                        background: mod.tint,
                        color: mod.accent,
                      }}
                    >
                      <Icon size={17} />
                    </span>
                    <ArrowUpRight size={15} style={{ color: 'var(--muted)' }} />
                  </div>
                  <div style={{ textAlign: 'left' }}>
                    <strong style={{ display: 'block', fontSize: 14 }}>{mod.title}</strong>
                    <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{mod.desc}</span>
                  </div>
                </motion.button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

function ServerAvatar({ guild, large = false }: { guild: Guild; large?: boolean }) {
  const size = large ? 54 : 34
  return imageURL(guild.iconUrl) ? (
    <img
      className="server-avatar"
      src={guild.iconUrl!}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: large ? 14 : 9 }}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      className="server-avatar"
      aria-hidden="true"
      style={{ width: size, height: size, borderRadius: large ? 14 : 9, fontSize: large ? 22 : 14 }}
    >
      {guild.name.slice(0, 1).toUpperCase()}
    </span>
  )
}
