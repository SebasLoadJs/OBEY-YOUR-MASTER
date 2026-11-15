'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowUpRight,
  Disc3,
  Loader2,
  LogOut,
  Server,
  Sliders,
  Terminal,
  UserPlus,
  Users,
} from 'lucide-react'
import { ApiError, request, safeImageUrl } from '../../lib/api'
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
  prefix?: string
  language?: string
  djRoles?: string[]
  memberCount?: number
  playerActive?: boolean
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
        const paramGuild = searchParams.get('guild')
        const first =
          data.guilds.find((g) => g.id === paramGuild)?.id || data.guilds[0]?.id || null
        setActiveGuildId(first)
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
  }, [searchParams])

  const activeGuild: GuildSummary | null =
    context?.guilds.find((g) => g.id === activeGuildId) || context?.guilds[0] || null

  const music = useMusic(activeGuild?.id || null, context?.csrfToken || '')
  const elapsed = useElapsed(music.state)

  useEffect(() => {
    if (!activeGuild?.id || view !== 'overview') return
    request<GuildOverview>(`/api/guild/${activeGuild.id}/overview`)
      .then(setOverview)
      .catch(() => setOverview(null))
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
        onSelectGuild={setActiveGuildId}
        onBackToPanel={() => switchView('overview')}
        onLogout={handleLogout}
        musicSession={music}
      />
    )
  }

  const userAvatar = safeImageUrl(context.user.avatarUrl)

  const navItems: Array<{ id: PanelView; label: string; iconSrc: string }> = [
    { id: 'overview', label: 'Resumen', iconSrc: '/obey-icons/icon_home.svg' },
    { id: 'settings', label: 'Ajustes y DJ', iconSrc: '/obey-icons/icon_settings.svg' },
    { id: 'moderation', label: 'Moderación / AutoMod', iconSrc: '/obey-icons/icon_shield.svg' },
    { id: 'tickets', label: 'Tickets', iconSrc: '/obey-icons/icon_ticket.svg' },
    { id: 'embeds', label: 'Creador de Embeds', iconSrc: '/obey-icons/icon_edit.svg' },
    { id: 'leaderboard', label: 'Clasificación', iconSrc: '/obey-icons/icon_levels.svg' },
    { id: 'welcome', label: 'Bienvenida', iconSrc: '/obey-icons/icon_join.svg' },
    { id: 'logs', label: 'Registros / Logs', iconSrc: '/obey-icons/icon_document.svg' },
    { id: 'cards', label: 'Tarjetas', iconSrc: '/obey-icons/icon_image.svg' },
    { id: 'nodes', label: 'Nodos de Audio', iconSrc: '/obey-icons/icon_radio.svg' },
    { id: 'builder', label: 'Constructor', iconSrc: '/obey-icons/icon_blueprint.svg' },
  ]

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a0a0c] text-zinc-100">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Management Sidebar */}
        <aside className="flex w-[240px] shrink-0 flex-col border-r border-white/10 bg-[#0d0d11] max-md:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500 text-xs font-black text-white">
                O
              </span>
              <span className="text-lg font-extrabold tracking-tight text-white">
                OBEY<span className="text-rose-500">.</span>
              </span>
            </Link>
          </div>

          <div className="px-3 pb-3">
            <label className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Servidor activo
            </label>
            <select
              aria-label="Seleccionar servidor"
              value={activeGuild.id}
              onChange={(e) => setActiveGuildId(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#15151c] px-3 py-2 text-xs font-semibold text-white"
            >
              {context.guilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
            {navItems.map((item) => {
              const active = view === item.id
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
                  <img
                    src={item.iconSrc}
                    alt=""
                    className={`relative z-10 h-4 w-4 object-contain transition ${active ? 'opacity-100' : 'opacity-75'}`}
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
                  <img src="/obey-icons/icon_music.png" alt="" className="h-4 w-4 object-contain" />
                  Estudio Musical
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </nav>

          <div className="border-t border-white/10 p-3">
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
          <header className="flex items-center justify-between border-b border-white/10 bg-[#0d0d11] px-4 py-3 md:hidden">
            <select
              aria-label="Seleccionar servidor"
              value={activeGuild.id}
              onChange={(e) => setActiveGuildId(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#15151c] px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              {context.guilds.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => switchView('music')}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Disc3 className="h-3.5 w-3.5" />
              Música
            </button>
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
                  <div>
                    <h1 className="text-2xl font-bold text-white">{activeGuild.name}</h1>
                    <p className="text-xs text-zinc-400">Panel de gestión completa del bot y audio en vivo</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Users className="h-4 w-4 text-rose-400" />
                        Miembros
                      </div>
                      <p className="mt-2 text-2xl font-bold text-white">
                        {activeGuild.memberCount ?? overview?.memberCount ?? '—'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Activity className="h-4 w-4 text-rose-400" />
                        Reproductor
                      </div>
                      <p className="mt-2 text-2xl font-bold text-white">
                        {music.state?.active ? 'Activo' : 'En espera'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-[#121217] p-5">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Sliders className="h-4 w-4 text-rose-400" />
                        Prefijo / Idioma
                      </div>
                      <p className="mt-2 text-2xl font-bold text-white">
                        {overview?.prefix || '!'} · {overview?.language || 'es'}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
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
              {view === 'cards' ? <CardsModule guildId={activeGuild.id} /> : null}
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
