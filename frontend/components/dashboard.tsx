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
  Terminal,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api'
import { cachedRequest, setPanelCache } from '../lib/panel-cache'
import { imageURL, type Guild, type PanelContext } from '../lib/player-state'
import { useMusic } from '../lib/use-music'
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

type NavGroupId = 'general' | 'audio' | 'server'

type NavGroup = {
  id: NavGroupId
  title: string
  items: Array<{ id: PanelView; label: string; icon: typeof LayoutDashboard }>
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'general',
    title: 'General',
    items: [
      { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
      { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
      { id: 'help', label: 'Comandos', icon: HelpCircle },
    ],
  },
  {
    id: 'audio',
    title: 'Música & Audio',
    items: [
      { id: 'music', label: 'Reproductor', icon: Music2 },
      { id: 'library', label: 'Mi biblioteca', icon: Library },
      { id: 'nodes', label: 'Nodos NyxLink', icon: Radio },
    ],
  },
  {
    id: 'server',
    title: 'Servidor',
    items: [
      { id: 'configuration', label: 'Ajustes & AutoMod', icon: Sliders },
      { id: 'welcome', label: 'Bienvenida', icon: UserPlus },
      { id: 'cards', label: 'Tarjetas Canvas', icon: ImageIcon },
      { id: 'builder', label: 'Arquitectura', icon: Blocks },
    ],
  },
]

const ALL_TABS = NAV_GROUPS.flatMap(g => g.items)
const VALID_VIEWS = new Set<string>(ALL_TABS.map(t => t.id))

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
  const [context, setContext] = useState<PanelContext | null>(null)
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [guildQuery, setGuildQuery] = useState('')
  const [guildMenuOpen, setGuildMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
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

  const navigate = (id: string, page: PanelView, musicSubTab?: 'queue' | 'lyrics' | 'search') => {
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
  }

  const choose = (id: string, page = view, musicSubTab?: 'queue' | 'lyrics' | 'search') => {
    setMobileNavOpen(false)
    setGuildMenuOpen(false)
    if (!context?.guilds.some(guild => guild.id === id) || editorState.pending) return
    if (id === selected && page === view) {
      if (musicSubTab) setPlayerTab(musicSubTab)
      return
    }
    if (editorState.dirty) setIntent({ id, view: page })
    else navigate(id, page, musicSubTab)
  }

  const toggleGroup = (groupId: NavGroupId) => {
    setOpenGroups(curr => ({ ...curr, [groupId]: !curr[groupId] }))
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
        <ObeyMark avatarUrl={health?.avatarUrl} size={46} />
        <h1>{failure === 'session' ? 'Inicia sesión en OBEY' : 'No pude cargar tus servidores'}</h1>
        <p>
          {failure === 'session'
            ? 'Tu sesión de Discord expiró o aún no está activa. Conecta tu cuenta para abrir el panel.'
            : 'Conexión temporalmente no disponible. Tu configuración permanece intacta.'}
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {failure === 'session' ? (
            <a className="obey-btn obey-btn-discord" href="/login?returnTo=%2Fpanel">
              Entrar con Discord
            </a>
          ) : (
            <button className="primary" onClick={verify}>
              Reintentar
            </button>
          )}
          <a className="secondary" href="/">
            Inicio
          </a>
        </div>
      </main>
    )
  }

  if (!context) {
    return (
      <main className="center-state obey-aura-bg" aria-busy="true">
        <ObeyMark avatarUrl={health?.avatarUrl} size={46} />
        <h1>Cargando tu espacio</h1>
        <p role="status">Conectando con Discord y preparando tus servidores…</p>
      </main>
    )
  }

  const guild = context.guilds.find(item => item.id === selected)
  const activeTab = ALL_TABS.find(t => t.id === view) || ALL_TABS[0]
  const ActiveIcon = activeTab.icon

  return (
    <div className="ds-shell">
      <a className="skip-link" href="#main-content">
        Ir al contenido
      </a>

      {mobileNavOpen ? (
        <div className="studio-backdrop" aria-hidden="true" onClick={() => setMobileNavOpen(false)} />
      ) : null}

      {/* Discord-inspired Two-Column Compact Navigation */}
      <aside className={`ds-aside ${mobileNavOpen ? 'open' : ''}`} aria-label="Navegación principal del panel">
        {/* Column 1: Server Rail (56px) */}
        <nav className="ds-rail" aria-label="Servidores">
          <a href="/" className="ds-rail-item" title="OBEY YOUR MASTER · Inicio" aria-label="Volver al portal público">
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

        {/* Column 2: Compact Channel-Style Collapsible Menu (210px) */}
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
                  {guild ? guild.name : 'Elegir servidor'}
                </strong>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)' }}>
                  {guild?.memberCount != null
                    ? `${new Intl.NumberFormat('es').format(guild.memberCount)} miembros`
                    : `${context.guilds.length} servidores`}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
                <ChevronDown
                  size={15}
                  style={{
                    color: 'var(--muted)',
                    transform: guildMenuOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform .14s ease',
                  }}
                />
                {mobileNavOpen ? (
                  <X
                    size={16}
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
                  aria-label="Buscar servidor"
                >
                  <div style={{ position: 'relative', marginBottom: 6 }}>
                    <Search size={13} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--muted)' }} />
                    <input
                      type="search"
                      className="sidebar-search"
                      style={{ paddingLeft: 28, marginBottom: 0, fontSize: 12.5 }}
                      placeholder="Filtrar servidor..."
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
                          {isSel ? <Check size={13} style={{ color: 'var(--signal)', flex: 'none' }} /> : null}
                        </button>
                      )
                    })}
                    {filteredGuilds.length === 0 ? (
                      <p style={{ padding: '8px 10px', fontSize: 12, color: 'var(--muted)', margin: 0 }}>Sin coincidencias.</p>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <nav className="ds-nav-scroll" aria-label="Módulos">
            {NAV_GROUPS.map(group => {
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
                    {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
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
                            <Icon size={15} />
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

          {/* Compact Discord User Dock */}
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
                <span className="obey-dot-live" /> Conectado
              </span>
            </div>
            <a href="/commands/" className="studio-logout-icon" title="Catálogo de comandos" aria-label="Comandos">
              <Terminal size={14} />
            </a>
            <form action="/logout" method="post" style={{ margin: 0 }}>
              <input type="hidden" name="_csrf" value={context.csrfToken} />
              <button type="submit" className="studio-logout-icon" title="Cerrar sesión" aria-label="Cerrar sesión">
                <LogOut size={14} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="ds-main">
        {/* Linear Minimal Sticky Topbar */}
        <header className="ds-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="studio-menu-btn"
              aria-label="Abrir navegación"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={17} />
            </button>
            {guild ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span className="studio-crumb-guild">{guild.name}</span>
                <span style={{ color: 'var(--muted)' }}>/</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                  <ActiveIcon size={14} style={{ color: 'var(--accent)' }} />
                  {activeTab.label}
                </span>
              </div>
            ) : (
              <span style={{ fontWeight: 600, fontSize: 13.5 }}>Panel OBEY</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <a href="/status/" className="secondary studio-live-badge" style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}>
              <span className={health?.ready !== false ? 'obey-dot-live' : 'obey-dot-warn'} />
              Estado
            </a>
            {guild ? (
              <button
                type="button"
                className="secondary studio-top-cta"
                style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                onClick={() => choose(guild.id, view === 'music' ? 'configuration' : 'music')}
              >
                {view === 'music' ? (
                  <>
                    <Sliders size={13} /> Ajustes
                  </>
                ) : (
                  <>
                    <Music2 size={13} /> Reproductor
                  </>
                )}
              </button>
            ) : null}
          </div>
        </header>

        <main id="main-content" className="ds-content" tabIndex={-1}>
          {!context.guilds.length ? (
            <section className="panel-card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
              <h1>Sin servidores administrables</h1>
              <p style={{ color: 'var(--muted)', margin: '10px 0 20px' }}>
                Añade OBEY YOUR MASTER a un servidor donde tengas permisos de administración.
              </p>
              <a className="primary" href="/">
                Volver al portal
              </a>
            </section>
          ) : !guild ? (
            <section className="panel-card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
              <h1>{unavailable ? 'Servidor no disponible' : 'Selecciona un servidor'}</h1>
              <p style={{ color: 'var(--muted)', marginTop: 8 }}>
                Elige un servidor en la columna izquierda para comenzar.
              </p>
            </section>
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

        {/* Persistent Spotify Mini-Player Dock across non-music views */}
        {guild && view !== 'music' ? (
          <PlayerDock
            guild={guild}
            music={music}
            openMusic={tab => choose(guild.id, 'music', tab)}
            openLibrary={() => choose(guild.id, 'library')}
          />
        ) : null}
      </div>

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
  const [rawOv, setRawOv] = useState<OverviewApiPayload | null>(null)
  const [rawNd, setRawNd] = useState<NodesSummaryPayload | null>(null)
  const [rawSt, setRawSt] = useState<StatsSummaryPayload | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([
      cachedRequest<OverviewApiPayload>(`overview:${guild.id}`, `/api/guild/${guild.id}/overview`).catch(() => null),
      cachedRequest<NodesSummaryPayload>(`nodes:${guild.id}`, `/api/player/${guild.id}/nodes`).catch(() => null),
      cachedRequest<StatsSummaryPayload>(`stats:${guild.id}`, `/api/guild/${guild.id}/stats`).catch(() => null),
    ]).then(([ov, nd, st]) => {
      if (!active) return
      setRawOv(ov)
      setRawNd(nd)
      setRawSt(st)
    })
    return () => {
      active = false
    }
  }, [guild.id])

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
      toast.success(`${label}: ${nextVal ? 'activado' : 'desactivado'}`)
    } catch {
      toast.error(`No se pudo actualizar ${label}.`)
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
      toast.success(`Autoplay ${res.autoplay ? 'activado' : 'desactivado'}`)
    } catch {
      toast.error('Los ajustes de música cambiaron; revisa Ajustes.')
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
      {/* Clean Linear Server Header */}
      <header className="ln-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <ServerAvatar guild={guild} size={46} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0 }}>{guild.name}</h1>
            <p style={{ marginTop: 2, fontSize: 13, color: 'var(--muted)' }}>
              {snap?.memberCount != null ? `${new Intl.NumberFormat('es').format(snap.memberCount)} miembros` : 'Servidor Discord'}
              {snap?.onlineMembers != null ? ` · ${snap.onlineMembers} en línea` : ''}
              {snap?.activeNode ? ` · Audio ${snap.activeNode}` : ''}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="secondary" onClick={() => open('help')}>
            <HelpCircle size={14} /> Comandos ({snap?.prefix || '!'})
          </button>
          <button type="button" className="primary" onClick={() => open('music')}>
            <Music2 size={14} /> Abrir reproductor
          </button>
        </div>
      </header>

      {/* Hairline-divided 4-metric bar */}
      <section className="ln-metrics" aria-label="Indicadores del servidor">
        <button type="button" className="ln-metric" onClick={() => open('configuration')}>
          <span className="ln-metric-label">
            <Terminal size={13} /> Prefijo & Idioma
          </span>
          <strong className="ln-metric-value">
            <code className="obey-mono">{snap?.prefix || '!'}</code> · {snap?.language || 'ES'}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Volumen base {snap?.defaultVolume ?? 100}%</span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('configuration')}>
          <span className="ln-metric-label">
            <Shield size={13} /> AutoMod
          </span>
          <strong className="ln-metric-value">{snap ? `${snap.automodActive} / 7` : '—'}</strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Escudos activos</span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('nodes')}>
          <span className="ln-metric-label">
            <Radio size={13} /> Audio NyxLink
          </span>
          <strong className="ln-metric-value" style={{ fontSize: 16 }}>
            {snap?.activeNode || 'Automático'}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {snap?.activeNodePing != null ? `${snap.activeNodePing} ms latencia` : 'Clúster en vivo'}
          </span>
        </button>

        <button type="button" className="ln-metric" onClick={() => open('stats')}>
          <span className="ln-metric-label">
            <Users size={13} /> Actividad
          </span>
          <strong className="ln-metric-value">
            {snap?.memberCount != null ? new Intl.NumberFormat('es').format(snap.memberCount) : '—'}
          </strong>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {snap?.warnCount != null ? `${snap.warnCount} avisos · ${snap.ticketCount ?? 0} tickets` : 'Ver analítica'}
          </span>
        </button>
      </section>

      {/* Main Split: Quick Module Controls + Community Presence | Spotify Player + Wild Joker Identity */}
      <div className="ln-split">
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          {/* Hairline Module Controls */}
          <section className="ln-panel" aria-label="Control rápido de módulos">
            <div className="ln-panel-head">
              <strong style={{ fontSize: 14 }}>Módulos y automatización</strong>
              <button
                type="button"
                className="text-button"
                style={{ minHeight: 24, padding: 0, fontSize: 12.5, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => open('configuration')}
              >
                Configuración avanzada <ArrowUpRight size={13} />
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Escudo Anti-Spam</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Detecta y frena ráfagas de mensajes repetidos.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(snap?.antiSpam)}
                aria-label="Alternar Escudo Anti-Spam"
                disabled={!snap || busyKey === 'antiSpam'}
                className="studio-mini-switch"
                data-on={snap?.antiSpam ? 'true' : 'false'}
                onClick={() => toggleAutomodField('antiSpam', 'Anti-Spam')}
              >
                <span className="studio-mini-switch-thumb" />
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Anti-Invites</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Bloquea enlaces de invitación a otros servidores.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(snap?.antiDiscord)}
                aria-label="Alternar Anti-Invites"
                disabled={!snap || busyKey === 'antiDiscord'}
                className="studio-mini-switch"
                data-on={snap?.antiDiscord ? 'true' : 'false'}
                onClick={() => toggleAutomodField('antiDiscord', 'Anti-Invites')}
              >
                <span className="studio-mini-switch-thumb" />
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Filtro de Enlaces</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Elimina URLs externas no autorizadas.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(snap?.antiLinks)}
                aria-label="Alternar Filtro de Enlaces"
                disabled={!snap || busyKey === 'antiLinks'}
                className="studio-mini-switch"
                data-on={snap?.antiLinks ? 'true' : 'false'}
                onClick={() => toggleAutomodField('antiLinks', 'Filtro de Enlaces')}
              >
                <span className="studio-mini-switch-thumb" />
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Autoplay Musical</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Continúa con pistas similares al terminar la cola.</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(snap?.autoplay)}
                aria-label="Alternar Autoplay Musical"
                disabled={!snap || busyKey === 'autoplay'}
                className="studio-mini-switch"
                data-on={snap?.autoplay ? 'true' : 'false'}
                onClick={toggleAutoplayQuick}
              >
                <span className="studio-mini-switch-thumb" />
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Bienvenida automática</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {snap?.welcomeChannelName ? `Publicando en ${snap.welcomeChannelName}` : 'Asigna un canal y mensaje de entrada.'}
                </span>
              </div>
              <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => open('welcome')}>
                Editar
              </button>
            </div>

            <div className="ln-row">
              <div style={{ minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>Logs y auditoría</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {snap?.logsConfigured ? 'Registro activo en Discord' : 'Sin canal principal configurado'}
                </span>
              </div>
              <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => open('configuration')}>
                Ajustar
              </button>
            </div>
          </section>

          {/* Compact Presence Breakdown Strip */}
          <section className="ln-panel" style={{ padding: 16, display: 'grid', gap: 10 }} aria-label="Presencia de miembros">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Activity size={14} style={{ color: 'var(--signal)' }} /> Presencia de miembros
              </span>
              <button
                type="button"
                className="text-button"
                style={{ minHeight: 22, padding: 0, fontSize: 12, color: 'var(--muted)' }}
                onClick={() => open('stats')}
              >
                Ver analítica →
              </button>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${onlinePct}%`, background: '#22c55e' }} />
              <div style={{ width: `${idlePct}%`, background: '#f5b942' }} />
              <div style={{ width: `${dndPct}%`, background: '#e11d48' }} />
            </div>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: 'var(--muted)' }}>
              <span>En línea: {snap?.onlineMembers ?? '—'}</span>
              <span>Ausente: {snap?.idleMembers ?? 0}</span>
              <span>No molestar: {snap?.dndMembers ?? 0}</span>
              <span>Desconectados: {snap?.offlineMembers ?? 0}</span>
            </div>
          </section>
        </div>

        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          {/* Compact Spotify Now Playing Panel */}
          <MusicPanel
            guild={guild}
            csrfToken={csrfToken}
            session={music}
            verify={verify}
            openLibrary={() => open('library')}
            openMusic={() => open('music')}
          />

          {/* Wild Joker Identity & Studio Shortcuts */}
          <section className="ln-joker-card" aria-label="Personalización y arquitectura OBEY">
            <img
              src="/wild-joker.png"
              alt="Wild Joker"
              width={64}
              height={64}
              style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flex: 'none', border: '1px solid rgba(225,29,72,0.45)' }}
            />
            <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 8 }}>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>Identidad visual & Estructura</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Personaliza tarjetas de rango/bienvenida o organiza canales y roles.
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => open('cards')}>
                  Tarjetas Canvas
                </button>
                <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => open('builder')}>
                  Arquitectura
                </button>
              </div>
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
