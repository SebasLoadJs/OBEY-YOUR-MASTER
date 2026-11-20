'use client'

import { useState, type FormEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  Heart,
  Home,
  LayoutDashboard,
  ListMusic,
  LogOut,
  Plus,
  Search,
  Settings,
  Volume2,
} from 'lucide-react'
import { safeImageUrl } from '../../lib/api'
import type { AuthUser, GuildSummary, UserPlaylist, VoiceChannel } from '../../lib/types'
import { BotAvatar } from '../PublicChrome'
import { GuildSwitcher } from '../GuildSwitcher'
import { OBEY_INPUT_CLASS } from '../ui/Controls'

export type StudioView = 'home' | 'queue' | 'search' | 'history' | 'liked' | 'playlist' | 'artist' | 'album'

export function MusicSidebar({
  collapsed,
  onToggleCollapse,
  user,
  guilds,
  activeGuild,
  onSelectGuild,
  voiceChannels,
  activeVoiceId,
  activeView,
  selectedPlaylistId,
  queueCount,
  playlists,
  onNavigate,
  onSelectPlaylist,
  onCreatePlaylist,
  onOpenServerSettings,
  onBackToPanel,
  onLogout,
}: {
  collapsed: boolean
  onToggleCollapse: () => void
  user: AuthUser
  guilds: GuildSummary[]
  activeGuild: GuildSummary
  onSelectGuild: (guildId: string) => void
  voiceChannels: VoiceChannel[]
  activeVoiceId: string | null | undefined
  activeView: StudioView
  selectedPlaylistId: string | null
  queueCount: number
  playlists: UserPlaylist[]
  onNavigate: (view: StudioView) => void
  onSelectPlaylist: (playlistId: string) => void
  onCreatePlaylist: (name: string) => Promise<void>
  onOpenServerSettings?: () => void
  onBackToPanel?: () => void
  onLogout: () => void
}) {
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [searchingLib, setSearchingLib] = useState(false)
  const [libQuery, setLibQuery] = useState('')

  const filteredPlaylists = libQuery.trim()
    ? playlists.filter((pl) => pl.name.toLowerCase().includes(libQuery.trim().toLowerCase()))
    : playlists

  const activeChannel = voiceChannels.find((c) => c.id === activeVoiceId)
  const userAvatar = safeImageUrl(user.avatarUrl)

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return
    await onCreatePlaylist(trimmed)
    setNewName('')
    setCreating(false)
  }

  return (
    <aside
      className={`hidden h-full shrink-0 flex-col border-r border-white/10 bg-[#0d0d11] transition-all duration-200 md:flex ${
        collapsed ? 'w-[74px]' : 'w-[250px]'
      }`}
    >
      {/* Brand + Collapse */}
      <div className="flex h-14 items-center justify-between px-4">
        {!collapsed ? (
          <div className="flex items-center gap-2.5">
            <BotAvatar size={28} showPulse />
            <span className="text-lg font-extrabold tracking-tight text-white">
              OBEY<span className="text-rose-500">.</span>
            </span>
          </div>
        ) : (
          <div className="mx-auto">
            <BotAvatar size={30} showPulse />
          </div>
        )}
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Contraer barra lateral"
            aria-label="Contraer barra lateral"
            className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {collapsed ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expandir barra lateral"
          aria-label="Expandir barra lateral"
          className="mx-auto mb-2 rounded-md p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      ) : null}

      {/* Playing in */}
      <div className="px-3 pb-3">
        {!collapsed ? (
          <div className="mb-1.5 flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
              Reproduciendo en
            </p>
            {onOpenServerSettings ? (
              <button
                type="button"
                onClick={onOpenServerSettings}
                title={`Configuración del servidor: ${activeGuild.name}`}
                aria-label="Configuración rápida del servidor"
                className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
        <GuildSwitcher
          guilds={guilds}
          activeGuild={activeGuild}
          onSelect={onSelectGuild}
          collapsed={collapsed}
          subtitle={
            <span className="flex items-center gap-1">
              <Volume2 className="h-3 w-3 shrink-0 text-rose-400" />
              <span className="truncate">
                {activeChannel
                  ? `${activeChannel.name}${activeChannel.members > 0 ? ` · ${activeChannel.members}` : ''}`
                  : 'Sin canal de voz'}
              </span>
            </span>
          }
        />
      </div>

      {/* Navigation & Library */}
      <div className="flex-1 overflow-y-auto px-3 py-1">
        <nav className="space-y-1" aria-label="Navegación musical">
          <SidebarButton
            collapsed={collapsed}
            active={activeView === 'home'}
            icon={<Home className="h-4 w-4 shrink-0" />}
            label="Inicio"
            onClick={() => onNavigate('home')}
          />
          <SidebarButton
            collapsed={collapsed}
            active={activeView === 'queue'}
            icon={<ListMusic className="h-4 w-4 shrink-0" />}
            label="Cola"
            badge={queueCount > 0 ? String(queueCount) : undefined}
            onClick={() => onNavigate('queue')}
          />
          <SidebarButton
            collapsed={collapsed}
            active={activeView === 'history'}
            icon={<Clock className="h-4 w-4 shrink-0" />}
            label="Historial"
            onClick={() => onNavigate('history')}
          />
          <SidebarButton
            collapsed={collapsed}
            active={activeView === 'liked'}
            icon={<Heart className="h-4 w-4 shrink-0" />}
            label="Favoritos"
            onClick={() => onNavigate('liked')}
          />
        </nav>

        {/* Playlists */}
        {!collapsed ? (
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                Tu Biblioteca
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSearchingLib((prev) => !prev)
                    if (searchingLib) setLibQuery('')
                  }}
                  title="Buscar en tu biblioteca"
                  aria-label="Buscar en tu biblioteca"
                  className={`rounded-md p-1 transition hover:bg-white/5 hover:text-white ${
                    searchingLib ? 'text-rose-400' : 'text-zinc-400'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCreating((prev) => !prev)}
                  title="Crear playlist"
                  aria-label="Crear playlist"
                  className="rounded-md p-1 text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {searchingLib ? (
              <div className="mb-2 px-1">
                <input
                  type="text"
                  value={libQuery}
                  onChange={(e) => setLibQuery(e.target.value)}
                  placeholder="Filtrar playlists…"
                  autoFocus
                  className={`${OBEY_INPUT_CLASS} !rounded-lg !px-2.5 !py-1.5 !text-xs`}
                />
              </div>
            ) : null}

            {creating ? (
              <form onSubmit={handleCreate} className="mb-2 px-1">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nombre de la playlist…"
                  maxLength={60}
                  autoFocus
                  className={`${OBEY_INPUT_CLASS} !rounded-lg !px-2.5 !py-1.5 !text-xs`}
                />
              </form>
            ) : null}

            <div className="space-y-0.5">
              {filteredPlaylists.length === 0 ? (
                <p className="px-2 py-2 text-xs text-zinc-500">
                  {playlists.length === 0 ? 'Sin playlists aún' : 'Sin coincidencias'}
                </p>
              ) : (
                filteredPlaylists.map((pl) => {
                  const id = pl._id || pl.id || pl.name
                  const isActive = activeView === 'playlist' && selectedPlaylistId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectPlaylist(id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        isActive
                          ? 'bg-white/10 font-semibold text-white'
                          : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                      }`}
                    >
                      <Disc3 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate">{pl.name}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Footer: Back to Panel & User */}
      <div className="space-y-2 border-t border-white/10 p-3">
        {onBackToPanel ? (
          <button
            type="button"
            onClick={onBackToPanel}
            title="Volver al Panel del servidor"
            className={`flex w-full items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0 text-rose-400" />
            {!collapsed ? <span>Volver al Panel</span> : null}
          </button>
        ) : null}

        <div
          className={`flex items-center gap-2.5 rounded-xl bg-[#15151c] p-2 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          {userAvatar ? (
            <img src={userAvatar} alt={user.name} className="h-7 w-7 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-xs font-bold text-white">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          {!collapsed ? (
            <>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-200">{user.name}</span>
              <button
                type="button"
                onClick={onLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="rounded-md p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </aside>
  )
}

function SidebarButton({
  collapsed,
  active,
  icon,
  label,
  badge,
  onClick,
}: {
  collapsed: boolean
  active: boolean
  icon: React.ReactNode
  label: string
  badge?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
        active
          ? 'bg-white/10 text-white'
          : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
      } ${collapsed ? 'justify-center px-0' : ''}`}
    >
      <span className={active ? 'text-rose-400' : ''}>{icon}</span>
      {!collapsed ? <span className="flex-1 truncate text-left">{label}</span> : null}
      {!collapsed && badge ? (
        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
          {badge}
        </span>
      ) : null}
    </button>
  )
}
