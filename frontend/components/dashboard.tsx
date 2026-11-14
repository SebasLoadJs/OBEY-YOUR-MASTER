'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BarChart3,
  Blocks,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  LogOut,
  Music2,
  Radio,
  Search,
  Sliders,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { ApiError, request } from '../lib/api'
import { imageURL, type Guild, type PanelContext } from '../lib/player-state'
import { Glyph, MusicPanel } from './music'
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

const PANEL_TABS: Array<{ id: PanelView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
  { id: 'music', label: 'Música', icon: Music2 },
  { id: 'nodes', label: 'Nodos', icon: Radio },
  { id: 'configuration', label: 'Configuración', icon: Sliders },
  { id: 'welcome', label: 'Bienvenida', icon: UserPlus },
  { id: 'cards', label: 'Tarjetas', icon: ImageIcon },
  { id: 'builder', label: 'Builder', icon: Blocks },
  { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'help', label: 'Ayuda', icon: HelpCircle },
]

const VALID_VIEWS = new Set<string>(PANEL_TABS.map(t => t.id))

export function Dashboard() {
  const [context, setContext] = useState<PanelContext | null>(null)
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [guildQuery, setGuildQuery] = useState('')
  const [failure, setFailure] = useState<'session' | 'network' | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<PanelView>('overview')
  const [editorState, setEditorState] = useState({ dirty: false, pending: false })
  const [intent, setIntent] = useState<{ id: string; view: PanelView } | null>(null)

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
    setEditorState({ dirty: false, pending: false })
    setIntent(null)
    const query = new URLSearchParams({ server: id })
    if (page !== 'overview') query.set('view', page)
    window.history.replaceState(null, '', '/panel/?' + query.toString())
  }

  const choose = (id: string, page = view) => {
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

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Ir al contenido
      </a>
      <aside className="sidebar" aria-label="Tus servidores">
        <a href="/" className="brand">
          <ObeyMark avatarUrl={health?.avatarUrl} />
          <span>
            <strong style={{ fontFamily: "var(--font-display,'Genta',sans-serif)", letterSpacing: '0.06em' }}>OBEY</strong>
            <small style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span className={health?.ready !== false ? 'obey-dot-live' : 'obey-dot-warn'} />
              Consola Studio
            </small>
          </span>
        </a>

        <div className="sidebar-heading">
          <h2>Tus servidores</h2>
          <span>{context.guilds.length}</span>
        </div>

        {context.guilds.length > 4 ? (
          <div style={{ position: 'relative', marginBottom: 4 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--muted)' }} />
            <input
              type="search"
              className="sidebar-search"
              style={{ paddingLeft: 30 }}
              placeholder="Filtrar servidor..."
              value={guildQuery}
              onChange={e => setGuildQuery(e.target.value)}
            />
          </div>
        ) : null}

        <nav className="server-list" aria-label="Elegir servidor">
          {filteredGuilds.map(item => (
            <button
              key={item.id}
              className={selected === item.id ? 'selected' : ''}
              aria-pressed={selected === item.id}
              disabled={editorState.pending}
              onClick={() => choose(item.id)}
            >
              <ServerAvatar guild={item} />
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="account" style={{ marginTop: 6 }}>
            {imageURL(context.user.avatarUrl) ? (
              <img src={context.user.avatarUrl!} alt="" width={36} height={36} />
            ) : (
              <span className="account-avatar">{context.user.name.slice(0, 1)}</span>
            )}
            <div>
              <strong>{context.user.name}</strong>
              <span>Sesión Discord verificada</span>
            </div>
          </div>
          <form action="/logout" method="post" style={{ marginTop: 10 }}>
            <input type="hidden" name="_csrf" value={context.csrfToken} />
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                color: 'var(--muted)',
              }}
            >
              <LogOut size={13} />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <main id="main-content" className="workspace" tabIndex={-1}>
        <div className="workspace-bar">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text)', fontWeight: 600 }}>
            <Sparkles size={14} style={{ color: 'var(--signal)' }} />
            Panel de control OBEY
          </span>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <a href="/">Inicio</a>
            <a href="/commands/">Comandos</a>
            <a href="/status/">Estado</a>
          </div>
        </div>

        <div className="mobile-server">
          <label htmlFor="server-select">Servidor</label>
          <select
            id="server-select"
            disabled={editorState.pending}
            value={selected || ''}
            onChange={event => choose(event.target.value)}
          >
            <option value="" disabled>
              Elige un servidor
            </option>
            {context.guilds.map(item => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        {!context.guilds.length ? (
          <section className="empty-workspace">
            <h1>Tu comunidad empieza aquí</h1>
            <p>No hay servidores con OBEY que puedas administrar con esta cuenta.</p>
            <a className="primary" href="/">
              Volver al inicio
            </a>
          </section>
        ) : !guild ? (
          <section className="empty-workspace">
            <h1>{unavailable ? 'Este servidor no está disponible' : 'Elige tu servidor'}</h1>
            <p>Selecciona uno de tus servidores en la barra lateral para gestionar música y configuración.</p>
          </section>
        ) : (
          <>
            <header className="workspace-heading-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                <ServerAvatar guild={guild} large />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h1 style={{ fontSize: 'clamp(22px, 2.5vw, 30px)', margin: 0 }}>{guild.name}</h1>
                    <span className="obey-pill obey-pill-ok" style={{ fontSize: 11.5 }}>
                      <span className="obey-dot-live" />
                      Sincronizado en vivo
                    </span>
                  </div>
                  <p style={{ marginTop: 6, color: 'var(--muted)', fontSize: 13.5 }}>
                    {guild.memberCount === null
                      ? 'Tu espacio de comunidad'
                      : `${new Intl.NumberFormat('es').format(guild.memberCount)} miembros`}
                    {' · '}Cambios instantáneos sin recargar la página
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="secondary"
                  style={{ minHeight: 38, padding: '6px 12px', fontSize: 13 }}
                  onClick={() => choose(guild.id, 'music')}
                >
                  <Music2 size={14} style={{ marginRight: 6 }} />
                  Cola y música
                </button>
                <button
                  type="button"
                  className="primary"
                  style={{ minHeight: 38, padding: '6px 12px', fontSize: 13 }}
                  onClick={() => choose(guild.id, 'configuration')}
                >
                  <Sliders size={14} style={{ marginRight: 6 }} />
                  Ajustes y AutoMod
                </button>
              </div>
            </header>

            <nav className="page-navigation" aria-label="Secciones del panel">
              {PANEL_TABS.map(page => {
                const Icon = page.icon
                const isActive = view === page.id
                return (
                  <button
                    key={page.id}
                    aria-current={isActive ? 'page' : undefined}
                    disabled={editorState.pending}
                    onClick={() => choose(guild.id, page.id)}
                  >
                    <Icon size={15} style={{ color: isActive ? 'var(--accent)' : 'var(--muted)' }} />
                    {page.label}
                  </button>
                )
              })}
            </nav>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${guild.id}:${view}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                {view === 'overview' ? (
                  <div className="workspace-grid">
                    <MusicPanel
                      key={guild.id}
                      guild={guild}
                      csrfToken={context.csrfToken}
                      verify={verify}
                      openLibrary={() => choose(guild.id, 'library')}
                      openMusic={() => choose(guild.id, 'music')}
                    />
                    <Tools guild={guild} open={page => choose(guild.id, page)} />
                  </div>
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
          </>
        )}

        <footer className="workspace-footer">
          <span>OBEY YOUR MASTER · Consola Web en tiempo real</span>
          <div style={{ display: 'flex', gap: 16 }}>
            {guild ? (
              <button
                type="button"
                className="text-button"
                style={{ padding: 0, minHeight: 'auto', fontSize: 13 }}
                onClick={() => choose(guild.id, 'help')}
              >
                Ayuda y comandos de {guild.name}
              </button>
            ) : null}
            <a href="/commands/">Catálogo público</a>
          </div>
        </footer>
      </main>

      {intent && <NavigationConfirm cancel={() => setIntent(null)} proceed={() => navigate(intent.id, intent.view)} />}
    </div>
  )
}

function ServerAvatar({ guild, large = false }: { guild: Guild; large?: boolean }) {
  const size = large ? 58 : 40
  return imageURL(guild.iconUrl) ? (
    <img
      className="server-avatar"
      src={guild.iconUrl!}
      alt=""
      width={size}
      height={size}
      style={large ? { width: 58, height: 58, borderRadius: 15 } : undefined}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      className="server-avatar"
      aria-hidden="true"
      style={large ? { width: 58, height: 58, borderRadius: 15, fontSize: 24 } : undefined}
    >
      {guild.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function Tools({ guild, open }: { guild: Guild; open: (page: PanelView) => void }) {
  const links = [
    { name: 'Música', text: 'Buscar, reproducir y ordenar la cola.', icon: 'play', url: `/panel/?server=${guild.id}&view=music`, view: 'music' as const },
    { name: 'Configuración & AutoMod', text: 'Prefijo, idioma, canales y filtros.', icon: 'settings', url: `/panel/?server=${guild.id}&view=configuration`, view: 'configuration' as const },
    { name: 'Bienvenida', text: 'Mensaje, canal y vista previa.', icon: 'profile', url: `/panel/?server=${guild.id}&view=welcome`, view: 'welcome' as const },
    { name: 'Tarjetas Canvas', text: 'Sube y activa fondos propios.', icon: 'palette', url: `/panel/?server=${guild.id}&view=cards`, view: 'cards' as const },
    { name: 'Builder', text: 'Estructura y plantillas del servidor.', icon: 'blueprint', url: `/panel/?server=${guild.id}&view=builder`, view: 'builder' as const },
    { name: 'Nodos NyxLink', text: 'Selector de servidor de audio.', icon: 'radio', url: `/panel/?server=${guild.id}&view=nodes`, view: 'nodes' as const },
    { name: 'Estadísticas', text: 'Actividad, roles e invitaciones.', icon: 'chart', url: `/panel/?server=${guild.id}&view=stats`, view: 'stats' as const },
    { name: 'Biblioteca', text: 'Tus listas y canciones favoritas.', icon: 'like', url: `/panel/?server=${guild.id}&view=library`, view: 'library' as const },
  ]
  return (
    <aside className="tools" aria-labelledby="tools-title">
      <h2 id="tools-title">Accesos del servidor</h2>
      <p>Todo se actualiza al instante sin recargar la pestaña.</p>
      <div className="tool-list">
        {links.map(link => (
          <a
            href={link.url}
            key={link.name}
            onClick={event => {
              if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                event.preventDefault()
                open(link.view)
              }
            }}
          >
            <Glyph name={link.icon} />
            <div>
              <strong>{link.name}</strong>
              <span>{link.text}</span>
            </div>
            <span aria-hidden="true">›</span>
          </a>
        ))}
      </div>
    </aside>
  )
}
