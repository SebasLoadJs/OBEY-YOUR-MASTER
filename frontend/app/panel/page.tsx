'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowUpRight,
  Blocks,
  Disc3,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  PlusCircle,
  Radio,
  Server,
  Shield,
  Sliders,
  Terminal,
  Ticket,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { ApiError, request, safeImageUrl } from '../../lib/api'
import { OBEY_LINKS } from '../../lib/use-public-health'
import { BotAvatar, GitHubIcon } from '../../components/PublicChrome'
import { GuildSwitcher } from '../../components/GuildSwitcher'
import type { GuildSummary, PanelContext } from '../../lib/types'
import { useElapsed, useMusic } from '../../lib/use-music'
import { MusicStudio } from '../../components/music/MusicStudio'
import { PlayerDock } from '../../components/music/PlayerDock'
import { ServerSettingsModule } from '../../components/panel/ServerSettingsModule'
import { WelcomeModule } from '../../components/panel/WelcomeModule'
import { LogsModule } from '../../components/panel/LogsModule'
import { BuilderModule, CardsModule, NodesModule } from '../../components/panel/ExtraModules'
import { ModerationModule } from '../../components/panel/ModerationModule'
import { TicketsModule } from '../../components/panel/TicketsModule'
import { EmbedBuilderModule } from '../../components/panel/EmbedBuilderModule'
import { LeaderboardModule } from '../../components/panel/LeaderboardModule'

type PanelView =
  | 'music'
  | 'overview'
  | 'settings'
  | 'welcome'
  | 'moderation'
  | 'tickets'
  | 'embeds'
  | 'leaderboard'
  | 'logs'
  | 'cards'
  | 'nodes'
  | 'builder'

type GuildOverview = {
  guild?: { memberCount?: number }
  settings?: {
    prefix?: string
    language?: string
    djroles?: string[]
  }
}

const VALID_VIEWS: PanelView[] = [
  'music',
  'overview',
  'settings',
  'welcome',
  'moderation',
  'tickets',
  'embeds',
  'leaderboard',
  'logs',
  'cards',
  'nodes',
  'builder',
]

function PanelContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawView = searchParams.get('view') as PanelView | null
  const initialView: PanelView = rawView && VALID_VIEWS.includes(rawView) ? rawView : 'music'

  const [context, setContext] = useState<PanelContext | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)
  const [activeGuildId, setActiveGuildId] = useState<string | null>(null)
  const [view, setView] = useState<PanelView>(initialView)
  const [overview, setOverview] = useState<GuildOverview | null>(null)
  const [overviewUpdatedAt, setOverviewUpdatedAt] = useState<number | null>(null)

  useEffect(() => {
    if (rawView && VALID_VIEWS.includes(rawView)) {
      setView(rawView)
    }
  }, [rawView])

  useEffect(() => {
    let cancelled = false
    request<PanelContext>('/api/panel/context')
      .then((data) => {
        if (cancelled) return
        setContext(data)
        const paramGuild =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('guild')
            : null
        let savedGuild: string | null = null
        try {
          savedGuild = typeof window !== 'undefined' ? window.localStorage.getItem('obey.activeGuildId') : null
        } catch {}
        const preferred =
          data.guilds.find((g) => g.id === paramGuild)?.id ||
          data.guilds.find((g) => g.id === savedGuild)?.id ||
          data.guilds.find((g) => g.playing)?.id ||
          data.guilds[0]?.id ||
          null
        setActiveGuildId(preferred)
        if (preferred) {
          try {
            window.localStorage.setItem('obey.activeGuildId', preferred)
          } catch {}
        }
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) {
          window.location.href = '/login?returnTo=/panel'
          return
        }
        setAuthError('No pude cargar tu sesión de Discord. Inténtalo de nuevo.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const selectGuild = useCallback(
    (guildId: string) => {
      setActiveGuildId(guildId)
      try {
        window.localStorage.setItem('obey.activeGuildId', guildId)
      } catch {}
      const params = new URLSearchParams(searchParams.toString())
      params.set('guild', guildId)
      router.replace(`/panel?${params.toString()}`)
    },
    [router, searchParams],
  )

  const activeGuild: GuildSummary | null =
    context?.guilds.find((g) => g.id === activeGuildId) || context?.guilds[0] || null

  const music = useMusic(activeGuild?.id || null, context?.csrfToken || '')
  const elapsed = useElapsed(music.state)

  useEffect(() => {
    if (!activeGuild?.id || view !== 'overview') return
    let cancelled = false
    const load = () => {
      request<GuildOverview>(`/api/guild/${activeGuild.id}/overview`)
        .then((res) => {
          if (!cancelled) {
            setOverview(res)
            setOverviewUpdatedAt(Date.now())
          }
        })
        .catch(() => {
          if (!cancelled) setOverview(null)
        })
    }
    load()
    const timer = setInterval(load, 15000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [activeGuild?.id, view])

  const handleLogout = useCallback(async () => {
    if (!context) return
    try {
      await request('/logout', { method: 'POST', csrfToken: context.csrfToken })
    } finally {
      window.location.href = '/'
    }
  }, [context])

  const switchView = useCallback(
    (nextView: PanelView) => {
      setView(nextView)
      const params = new URLSearchParams(searchParams.toString())
      params.set('view', nextView)
      if (activeGuild?.id) params.set('guild', activeGuild.id)
      router.replace(`/panel?${params.toString()}`)
    },
    [router, searchParams, activeGuild?.id],
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0a0c] text-zinc-300">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-rose-500" />
          Cargando tu espacio de OBEY…
        </div>
      </div>
    )
  }

  if (authError || !context) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0c] px-4 text-center">
        <p className="text-sm text-zinc-300">{authError || 'Sesión no disponible.'}</p>
        <a
          href="/login?returnTo=/panel"
          className="mt-4 rounded-full bg-rose-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-400"
        >
          Iniciar sesión con Discord
        </a>
      </div>
    )
  }

  if (!activeGuild) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0c] px-4 text-center">
        <Server className="mb-3 h-10 w-10 text-zinc-600" />
        <h1 className="text-lg font-bold text-white">No encontramos servidores administrables</h1>
        <p className="mt-1 max-w-md text-xs text-zinc-400">
          Necesitas permisos de administrador o gestionar servidor en al menos un servidor donde esté OBEY.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-white hover:bg-white/10"
        >
          Volver al inicio
        </Link>
      </div>
    )
  }

  if (view === 'music') {
    return (
      <MusicStudio
        user={context.user}
        guilds={context.guilds}
        activeGuild={activeGuild}
        csrfToken={context.csrfToken}
        onSelectGuild={selectGuild}
        onBackToPanel={() => switchView('overview')}
        onLogout={handleLogout}
        musicSession={music}
      />
    )
  }

  const userAvatar = safeImageUrl(context.user.avatarUrl)

  const navItems: Array<{ id: PanelView; label: string; Icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Resumen', Icon: LayoutDashboard },
    { id: 'settings', label: 'Ajustes y DJ', Icon: Sliders },
    { id: 'moderation', label: 'Moderación / AutoMod', Icon: Shield },
    { id: 'tickets', label: 'Tickets', Icon: Ticket },
    { id: 'embeds', label: 'Creador de Embeds', Icon: Pencil },
    { id: 'leaderboard', label: 'Clasificación', Icon: Trophy },
    { id: 'welcome', label: 'Bienvenida', Icon: UserPlus },
    { id: 'logs', label: 'Registros / Logs', Icon: FileText },
    { id: 'cards', label: 'Tarjetas Canvas', Icon: ImageIcon },
    { id: 'nodes', label: 'Nodos de Audio', Icon: Radio },
    { id: 'builder', label: 'Constructor', Icon: Blocks },
  ]

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a0a0c] text-zinc-100">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Management Sidebar */}
        <aside className="flex w-[240px] shrink-0 flex-col border-r border-white/10 bg-[#0d0d11] max-md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2.5">
              <BotAvatar size={28} showPulse />
              <span className="text-lg font-extrabold tracking-tight text-white">
                OBEY<span className="text-rose-500">.</span>
              </span>
            </Link>
          </div>

          <div className="px-3 pb-3">
            <span className="mb-1.5 block px-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Servidor activo
            </span>
            <GuildSwitcher
              guilds={context.guilds}
              activeGuild={activeGuild}
              onSelect={selectGuild}
            />
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
            {navItems.map((item) => {
              const active = view === item.id
              const NavIcon = item.Icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchView(item.id)}
                  className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active ? 'text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="panel-nav-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-white/10"
                    />
                  ) : null}
                  <NavIcon
                    className={`relative z-10 h-4 w-4 transition ${
                      active ? 'text-rose-400' : 'text-zinc-400'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                </button>
              )
            })}

            <div className="pt-3">
              <button
                type="button"
                onClick={() => switchView('music')}
                className="flex w-full items-center justify-between rounded-xl bg-rose-500/15 px-3 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
              >
                <span className="flex items-center gap-2.5">
                  <Disc3 className="h-4 w-4 text-rose-400" />
                  Estudio Musical
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </nav>

          <div className="space-y-2 border-t border-white/10 p-3">
            <div className="flex items-center justify-between gap-1.5 px-1 text-[11px] text-zinc-400">
              <a
                href={OBEY_LINKS.supportServer}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 transition hover:text-rose-300"
              >
                <MessageCircle className="h-3 w-3 text-rose-400" />
                Soporte
              </a>
              <a
                href={OBEY_LINKS.invite}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 transition hover:text-white"
              >
                <PlusCircle className="h-3 w-3" />
                Invitar
              </a>
              <a
                href={OBEY_LINKS.github}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 transition hover:text-white"
              >
                <GitHubIcon className="h-3 w-3" />
                GitHub
              </a>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-[#15151c] p-2">
              {userAvatar ? (
                <img src={userAvatar} alt={context.user.name} className="h-7 w-7 rounded-full object-cover" />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-700 text-xs font-bold text-white">
                  {context.user.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200">{context.user.name}</span>
              <button
                type="button"
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top header */}
          <header className="border-b border-white/10 bg-[#0d0d11] md:hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="flex items-center gap-2">
                <Link href="/" aria-label="Inicio OBEY">
                  <BotAvatar size={28} showPulse />
                </Link>
                <GuildSwitcher
                  guilds={context.guilds}
                  activeGuild={activeGuild}
                  onSelect={selectGuild}
                  compact
                />
              </div>
              <button
                type="button"
                onClick={() => switchView('music')}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Disc3 className="h-3.5 w-3.5" />
                Música
              </button>
            </div>
            <nav className="flex gap-1.5 overflow-x-auto px-4 pb-2.5">
              {navItems.map((item) => {
                const active = view === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchView(item.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      active ? 'bg-rose-500 text-white' : 'bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </nav>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeGuild.id}-${view}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="mx-auto max-w-4xl"
              >
              {view === 'overview' ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-bold text-white">{activeGuild.name}</h1>
                      <p className="text-xs text-zinc-400">Panel de gestión completa del bot y audio en vivo</p>
                    </div>
                    {overviewUpdatedAt ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Actualizado {new Date(overviewUpdatedAt).toLocaleTimeString('es-ES')}
                      </span>
                    ) : null}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Users className="h-4 w-4 text-rose-400" />
                        Miembros
                      </div>
                      <p className="mt-2 text-2xl font-bold text-white">
                        {overview?.guild?.memberCount ?? activeGuild.memberCount ?? '—'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Activity className="h-4 w-4 text-rose-400" />
                        Reproductor
                      </div>
                      <p className="mt-2 truncate text-lg font-bold text-white">
                        {music.state?.active && music.state.current
                          ? music.state.current.title
                          : 'En espera'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        {music.state?.active
                          ? music.state.paused
                            ? 'En pausa'
                            : 'Reproduciendo en vivo'
                          : 'Sin música activa'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Radio className="h-4 w-4 text-emerald-400" />
                        Conexión de Audio
                      </div>
                      <p className="mt-2 truncate text-lg font-bold text-white">
                        {music.state?.node?.label || music.state?.node?.name || music.state?.node?.id || 'Nodo Auto'}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            music.state?.node?.connected !== false && music.state?.node?.ready !== false
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                          }`}
                        />
                        {typeof music.state?.node?.ping === 'number'
                          ? `${music.state.node.ping} ms · Sincronizado`
                          : music.connection === 'live' || music.connection === 'ready'
                            ? 'WebSocket activo'
                            : 'Conectando…'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Sliders className="h-4 w-4 text-rose-400" />
                        Prefijo / Idioma
                      </div>
                      <p className="mt-2 text-2xl font-bold text-white">
                        {overview?.settings?.prefix || '!'} · {overview?.settings?.language || 'es'}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => switchView('music')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-gradient-to-br from-rose-500/15 to-[#121217] p-5 text-left transition hover:border-rose-500/40"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Estudio Musical</h2>
                        <p className="mt-1 text-xs text-zinc-400">Cola, búsqueda, letras y playlists</p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-rose-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('settings')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-white/20"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Ajustes y Rol DJ</h2>
                        <p className="mt-1 text-xs text-zinc-400">Prefijo, idioma, volumen y ecualizador</p>
                      </div>
                      <Sliders className="h-4 w-4 text-zinc-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('logs')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-sky-500/40"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Registros / Logs</h2>
                        <p className="mt-1 text-xs text-zinc-400">Auditoría por canales y exclusiones</p>
                      </div>
                      <FileText className="h-4 w-4 text-sky-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('moderation')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-rose-500/35"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Moderación</h2>
                        <p className="mt-1 text-xs text-zinc-400">AutoMod, filtros e historial de casos</p>
                      </div>
                      <Shield className="h-4 w-4 text-rose-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('tickets')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-emerald-500/35"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Tickets</h2>
                        <p className="mt-1 text-xs text-zinc-400">Panel de soporte y categoría activa</p>
                      </div>
                      <Ticket className="h-4 w-4 text-emerald-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('nodes')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-cyan-500/35"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Nodos de Audio</h2>
                        <p className="mt-1 text-xs text-zinc-400">Estado, latencia y nodo preferido</p>
                      </div>
                      <Radio className="h-4 w-4 text-cyan-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => switchView('welcome')}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-white/20"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Bienvenida</h2>
                        <p className="mt-1 text-xs text-zinc-400">Canal, mensaje y vista previa</p>
                      </div>
                      <UserPlus className="h-4 w-4 text-zinc-400" />
                    </button>

                    <Link
                      href="/commands"
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#121217] p-5 text-left transition hover:border-white/20"
                    >
                      <div>
                        <h2 className="text-sm font-bold text-white">Comandos Slash</h2>
                        <p className="mt-1 text-xs text-zinc-400">Explora todo el catálogo del bot</p>
                      </div>
                      <Terminal className="h-4 w-4 text-zinc-400" />
                    </Link>
                  </div>
                </div>
              ) : null}

              {view === 'settings' ? (
                <ServerSettingsModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'moderation' ? (
                <ModerationModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'tickets' ? (
                <TicketsModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'embeds' ? (
                <EmbedBuilderModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'leaderboard' ? (
                <LeaderboardModule guildId={activeGuild.id} />
              ) : null}
              {view === 'welcome' ? (
                <WelcomeModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'logs' ? (
                <LogsModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'nodes' ? (
                <NodesModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'cards' ? (
                <CardsModule guildId={activeGuild.id} csrfToken={context.csrfToken} />
              ) : null}
              {view === 'builder' ? <BuilderModule guildId={activeGuild.id} /> : null}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <PlayerDock
        state={music.state}
        elapsed={elapsed}
        pending={music.pending}
        isLiked={false}
        rightPanelOpen={false}
        onToggleRightPanel={() => switchView('music')}
        onOpenQueue={() => switchView('music')}
        onAction={music.action}
      />
    </div>
  )
}

export default function PanelPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0c] text-zinc-400">
          Cargando panel…
        </div>
      }
    >
      <PanelContent />
    </Suspense>
  )
}
