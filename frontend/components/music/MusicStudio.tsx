'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  GripVertical,
  Heart,
  Home,
  ListMusic,
  ListPlus,
  Loader2,
  MoreVertical,
  Play,
  Plus,
  Radio,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react'
import { formatDuration, formatSourceName, request, safeImageUrl } from '../../lib/api'
import type {
  AuthUser,
  DiscoverCatalog,
  GuildSummary,
  LibrarySnapshot,
  PlayerState,
  SearchAlbum,
  SearchArtist,
  SearchResponse,
  SearchSource,
  Track,
  UserPlaylist,
  VoiceChannel,
} from '../../lib/types'
import { useElapsed, useMusic, type PlayerActionName } from '../../lib/use-music'
import { useLyrics } from '../../lib/use-lyrics'
import { useArtworkColor } from '../../lib/use-artwork-color'
import { MusicSidebar, type StudioView } from './MusicSidebar'
import { NowPlayingPanel } from './NowPlayingPanel'
import { PlayerDock } from './PlayerDock'
import { LyricsModal } from './LyricsModal'
import { NodeSwitcher } from './NodeSwitcher'
import { PlatformIcon } from './PlatformIcons'
import { CustomSelect } from '../CustomSelect'
import { ServerSettingsModule } from '../panel/ServerSettingsModule'

type SearchTab = 'tracks' | 'albums' | 'artists'
type SessionActivityEntry = { id: string; text: string; time: string }

const SOURCE_OPTIONS: Array<{ id: SearchSource; label: string; subtitle: string }> = [
  { id: 'auto', label: 'Todo', subtitle: 'Automático · Mejor coincidencia global' },
  { id: 'spotify', label: 'Spotify', subtitle: 'Pistas, álbumes y artistas de Spotify' },
  { id: 'youtube', label: 'YouTube', subtitle: 'Videos musicales, remixes y directos' },
  { id: 'ytmusic', label: 'YT Music', subtitle: 'Audio oficial y versiones de estudio' },
  { id: 'applemusic', label: 'Apple Music', subtitle: 'Catálogo de Apple Music Hi-Res' },
  { id: 'deezer', label: 'Deezer', subtitle: 'Catálogo y éxitos en alta fidelidad' },
  { id: 'soundcloud', label: 'SoundCloud', subtitle: 'Remixes, sets y lanzamientos' },
  { id: 'qobuz', label: 'Qobuz', subtitle: 'Catálogo Hi-Res Studio' },
]

export function MusicStudio({
  user,
  guilds,
  activeGuild,
  csrfToken,
  onSelectGuild,
  onBackToPanel,
  onLogout,
  musicSession,
}: {
  user: AuthUser
  guilds: GuildSummary[]
  activeGuild: GuildSummary
  csrfToken: string
  onSelectGuild: (guildId: string) => void
  onBackToPanel?: () => void
  onLogout: () => void
  musicSession?: ReturnType<typeof useMusic>
}) {
  const internalSession = useMusic(musicSession ? null : activeGuild.id, csrfToken)
  const realMusic = musicSession || internalSession

  const state = realMusic.state
  const connection = realMusic.connection
  const pending = realMusic.pending
  const elapsed = useElapsed(state)

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [rightPanelOpen, setRightPanelOpen] = useState(true)
  const [lyricsOpen, setLyricsOpen] = useState(false)
  const [serverSettingsOpen, setServerSettingsOpen] = useState(false)
  const { lyrics, loading: lyricsLoading } = useLyrics(activeGuild.id, state)
  const [viewHistory, setViewHistory] = useState<StudioView[]>(['queue'])
  const [historyIdx, setHistoryIdx] = useState(0)
  const activeView = viewHistory[historyIdx] || 'queue'

  const [voiceChannels, setVoiceChannels] = useState<VoiceChannel[]>([])
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('')

  const [library, setLibrary] = useState<LibrarySnapshot | null>(null)
  const [recommendations, setRecommendations] = useState<Track[]>([])
  const [recommendationBasis, setRecommendationBasis] = useState<'personal' | 'guild_history' | 'none'>('none')
  const [discover, setDiscover] = useState<DiscoverCatalog | null>(null)
  const [discoverLoading, setDiscoverLoading] = useState(false)
  const [discoverGenreId, setDiscoverGenreId] = useState('0')
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null)
  const [selectedPlaylist, setSelectedPlaylist] = useState<UserPlaylist | null>(null)

  const [query, setQuery] = useState('')
  const [source, setSource] = useState<SearchSource>('auto')
  const [searchTab, setSearchTab] = useState<SearchTab>('tracks')
  const [searching, setSearching] = useState(false)
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null)
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const [instantTracks, setInstantTracks] = useState<Track[]>([])
  const [instantLoading, setInstantLoading] = useState(false)
  const searchBoxRef = useRef<HTMLDivElement>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null)
  const [albumPreview, setAlbumPreview] = useState<{ title: string; tracks: Track[] } | null>(null)
  const [albumLoading, setAlbumLoading] = useState(false)
  const [albumDetail, setAlbumDetail] = useState<{ album: SearchAlbum; tracks: Track[] } | null>(null)
  const [artistLoading, setArtistLoading] = useState(false)
  const [artistProfile, setArtistProfile] = useState<{
    artist: SearchArtist
    tracks: Track[]
    albums: SearchAlbum[]
  } | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const [activityFeed, setActivityFeed] = useState<SessionActivityEntry[]>([])
  const prevStateRef = useRef<{
    playbackId?: string
    paused?: boolean
    volume?: number
    filter?: string
    loop?: string
    shuffle?: boolean
    autoplay?: boolean
    queueTotal?: number
  } | null>(null)

  const pushActivity = useCallback((text: string) => {
    const now = new Date()
    const time = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    setActivityFeed((prev) => [{ id: `${now.getTime()}-${Math.random()}`, text, time }, ...prev].slice(0, 25))
  }, [])

  useEffect(() => {
    setActivityFeed([])
    prevStateRef.current = null
  }, [activeGuild.id])

  useEffect(() => {
    if (!state) return
    const prev = prevStateRef.current
    if (!prev) {
      prevStateRef.current = {
        playbackId: state.playbackId,
        paused: state.paused,
        volume: state.volume,
        filter: state.filter,
        loop: state.loop,
        shuffle: state.shuffle,
        autoplay: state.autoplay,
        queueTotal: state.queueTotal,
      }
      return
    }
    if (state.playbackId && state.playbackId !== prev.playbackId && state.current?.title) {
      pushActivity(`Reproduciendo "${state.current.title}"${state.current.requester ? ` (${state.current.requester})` : ''}`)
    }
    if (state.paused !== prev.paused) {
      pushActivity(state.paused ? 'Reproducción en pausa' : 'Reproducción reanudada')
    }
    if (typeof state.volume === 'number' && state.volume !== prev.volume) {
      pushActivity(`Volumen ajustado a ${state.volume}%`)
    }
    if (state.filter && state.filter !== prev.filter) {
      pushActivity(`Filtro de audio: ${state.filter === 'off' || state.filter === 'none' ? 'Desactivado' : state.filter}`)
    }
    if (state.loop && state.loop !== prev.loop) {
      pushActivity(`Modo repetición: ${state.loop}`)
    }
    if (typeof state.shuffle === 'boolean' && state.shuffle !== prev.shuffle) {
      pushActivity(state.shuffle ? 'Modo aleatorio activado' : 'Modo aleatorio desactivado')
    }
    if (typeof state.autoplay === 'boolean' && state.autoplay !== prev.autoplay) {
      pushActivity(state.autoplay ? 'Autoplay activado' : 'Autoplay desactivado')
    }
    if (typeof state.queueTotal === 'number' && state.queueTotal !== prev.queueTotal && state.queueTotal > (prev.queueTotal ?? 0)) {
      pushActivity(`Cola actualizada (${state.queueTotal} en espera)`)
    }
    prevStateRef.current = {
      playbackId: state.playbackId,
      paused: state.paused,
      volume: state.volume,
      filter: state.filter,
      loop: state.loop,
      shuffle: state.shuffle,
      autoplay: state.autoplay,
      queueTotal: state.queueTotal,
    }
  }, [state, pushActivity])

  const navigate = useCallback(
    (nextView: StudioView) => {
      setViewHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1)
        if (sliced[sliced.length - 1] === nextView) return sliced
        return [...sliced, nextView]
      })
      setHistoryIdx((prev) => prev + 1)
    },
    [historyIdx],
  )

  const canGoBack = historyIdx > 0
  const canGoForward = historyIdx < viewHistory.length - 1

  const loadLibrary = useCallback(async () => {
    try {
      const res = await request<{ success: boolean; data?: LibrarySnapshot }>(
        `/api/music/library/${activeGuild.id}`,
      )
      if (res?.data) setLibrary(res.data)
    } catch {
      // Ignore transient errors
    }
  }, [activeGuild.id])

  useEffect(() => {
    let cancelled = false
    setBanner(null)
    setSearchResult(null)
    setSelectedPlaylist(null)
    setVoiceChannels([])
    setSelectedVoiceId('')
    void loadLibrary()

    request<{ channels?: VoiceChannel[] }>(`/api/player/${activeGuild.id}/voice-channels`)
      .then((res) => {
        if (cancelled) return
        const list = res.channels || []
        setVoiceChannels(list)
        setSelectedVoiceId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''))
      })
      .catch(() => {
        if (!cancelled) setVoiceChannels([])
      })

    request<{ success: boolean; data?: { tracks?: Track[]; basis?: 'personal' | 'guild_history' | 'none' } }>(
      `/api/music/recommendations/${activeGuild.id}`,
    )
      .then((res) => {
        if (!cancelled) {
          setRecommendations(res?.data?.tracks || [])
          setRecommendationBasis(res?.data?.basis || 'none')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRecommendations([])
          setRecommendationBasis('none')
        }
      })

    setDiscoverGenreId('0')
    setDiscoverLoading(true)
    request<{ success: boolean; data?: DiscoverCatalog }>(
      `/api/music/discover/${activeGuild.id}?genreId=0`,
    )
      .then((res) => {
        if (!cancelled) setDiscover(res?.data || null)
      })
      .catch(() => {
        if (!cancelled) setDiscover(null)
      })
      .finally(() => {
        if (!cancelled) setDiscoverLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeGuild.id, loadLibrary])

  const handleSelectDiscoverGenre = useCallback(
    async (genreId: string) => {
      setDiscoverGenreId(genreId)
      setDiscoverLoading(true)
      try {
        const res = await request<{ success: boolean; data?: DiscoverCatalog }>(
          `/api/music/discover/${activeGuild.id}?genreId=${encodeURIComponent(genreId)}`,
        )
        if (res?.data) setDiscover(res.data)
      } catch {
        // Ignore transient genre fetch failure
      } finally {
        setDiscoverLoading(false)
      }
    },
    [activeGuild.id],
  )

  useEffect(() => {
    if (state?.voiceChannelId) {
      setSelectedVoiceId(state.voiceChannelId)
    }
  }, [state?.voiceChannelId])

  const handleAction = useCallback(
    async (name: PlayerActionName, value?: unknown) => realMusic.action(name, value),
    [realMusic],
  )

  const likedUris = useMemo(() => {
    const set = new Set<string>()
    for (const track of library?.liked || []) {
      if (track.uri) set.add(track.uri)
    }
    return set
  }, [library?.liked])

  const isTrackLiked = useCallback(
    (track?: Track | null) => Boolean(track?.uri && likedUris.has(track.uri)),
    [likedUris],
  )

  const toggleLike = async (track: Track) => {
    if (!track.uri) return
    const liked = !isTrackLiked(track)
    try {
      await request('/api/music/like', {
        method: 'POST',
        csrfToken,
        body: {
          trackId: track.identifier || track.uri,
          title: track.title,
          author: track.author,
          uri: track.uri,
          artwork: track.artworkUrl,
          length: track.length,
          isStream: Boolean(track.isStream),
          sourceName: track.sourceName,
          liked,
        },
      })
      await loadLibrary()
    } catch {
      setBanner('No pude actualizar tus favoritos en este momento.')
    }
  }

  const playOrAddUri = async (uri: string | null | undefined, label?: string, _trackObj?: Track) => {
    if (!uri) return
    const targetVoice = state?.voiceChannelId || selectedVoiceId
    if (!targetVoice) {
      setBanner('Selecciona un canal de voz arriba antes de reproducir música.')
      return
    }
    setBanner(null)
    try {
      const res = await request<{ ok: boolean; error?: string; added?: number; nowPlaying?: boolean; state?: PlayerState }>(
        `/api/player/${activeGuild.id}/add`,
        {
          method: 'POST',
          csrfToken,
          body: {
            uri,
            voiceChannelId: targetVoice,
            ...(typeof _trackObj?.title === 'string' && _trackObj.title ? { title: _trackObj.title } : {}),
            ...(typeof _trackObj?.author === 'string' && _trackObj.author ? { author: _trackObj.author } : {}),
          },
        },
      )
      if (!res.ok) {
        const msg = `No se pudo añadir${label ? ` "${label}"` : ''}: ${res.error || 'error_desconocido'}`
        setBanner(msg)
        toast.error(msg)
        return
      }
      const okMsg = res.nowPlaying ? `Reproduciendo ahora: ${label || 'pista'}` : `Añadido a la cola (${res.added || 1})`
      setBanner(okMsg)
      toast.success(okMsg)
      if (res.state) realMusic.applyState(res.state, activeGuild.id)
      else void realMusic.refresh(activeGuild.id)
    } catch {
      setBanner('No pude añadir la pista a la cola.')
      toast.error('No pude añadir la pista a la cola.')
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('obey_music_search_history')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setSearchHistory(parsed.filter((x) => typeof x === 'string').slice(0, 6))
      }
    } catch {}
  }, [])

  useEffect(() => {
    if (!searchFocused) return
    const onDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchFocused(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [searchFocused])

  useEffect(() => {
    const trimmed = query.trim()
    if (!searchFocused || trimmed.length < 2 || /^https?:\/\//i.test(trimmed)) {
      setInstantTracks([])
      setInstantLoading(false)
      return
    }
    let cancelled = false
    setInstantLoading(true)
    const timer = setTimeout(async () => {
      try {
        const res = await request<SearchResponse>(`/api/player/${activeGuild.id}/search`, {
          method: 'POST',
          csrfToken,
          body: { query: trimmed, kind: 'tracks', source },
        })
        if (!cancelled) {
          setInstantTracks((res.tracks || res.results || []).slice(0, 5))
        }
      } catch {
        if (!cancelled) setInstantTracks([])
      } finally {
        if (!cancelled) setInstantLoading(false)
      }
    }, 320)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, source, searchFocused, activeGuild.id, csrfToken])

  const saveSearchQuery = useCallback((term: string) => {
    setSearchHistory((prev) => {
      const next = [term, ...prev.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 6)
      try {
        localStorage.setItem('obey_music_search_history', JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

  const removeSearchHistoryItem = (term: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== term)
      try {
        localStorage.setItem('obey_music_search_history', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const runSearch = async (rawTerm: string) => {
    const trimmed = rawTerm.trim()
    if (!trimmed) return
    setQuery(trimmed)
    setSearchFocused(false)
    saveSearchQuery(trimmed)
    setSearching(true)
    setBanner(null)
    if (activeView !== 'search') navigate('search')
    try {
      const res = await request<SearchResponse>(`/api/player/${activeGuild.id}/search`, {
        method: 'POST',
        csrfToken,
        body: { query: trimmed, kind: 'all', source },
      })
      setSearchResult(res)
      if (res.preferredTab && ['tracks', 'albums', 'artists'].includes(res.preferredTab)) {
        setSearchTab(res.preferredTab)
      }
    } catch {
      setBanner('La búsqueda no respondió. Inténtalo de nuevo.')
    } finally {
      setSearching(false)
    }
  }

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault()
    await runSearch(query)
  }

  const handlePreviewAlbum = async (album: SearchAlbum) => {
    setAlbumDetail({ album, tracks: [] })
    setAlbumLoading(true)
    navigate('album')
    try {
      const res = await request<{ ok: boolean; title?: string; tracks?: Track[] }>(
        `/api/player/${activeGuild.id}/preview`,
        {
          method: 'POST',
          csrfToken,
          body: { uri: album.uri },
        },
      )
      if (res.ok && res.tracks) {
        setAlbumDetail({
          album: { ...album, title: res.title || album.title },
          tracks: res.tracks,
        })
      } else {
        toast.error('No se pudo cargar el detalle del álbum.')
      }
    } catch {
      toast.error('No se pudo cargar el detalle del álbum.')
    } finally {
      setAlbumLoading(false)
    }
  }

  const handleOpenArtist = async (artist: SearchArtist) => {
    const uri = artist.uri
    if (!uri) {
      toast.error('Este artista no tiene enlace de catálogo disponible.')
      return
    }
    setArtistProfile({ artist, tracks: [], albums: [] })
    setArtistLoading(true)
    navigate('artist')
    try {
      const res = await request<{
        artist?: SearchArtist
        tracks?: Track[]
        albums?: SearchAlbum[]
        error?: string
      }>(`/api/player/${activeGuild.id}/search`, {
        method: 'POST',
        csrfToken,
        body: { query: uri, kind: 'artist' },
      })
      if (res.error && (!res.tracks || res.tracks.length === 0)) {
        toast.error('No se pudo cargar el perfil completo del artista.')
      }
      setArtistProfile({
        artist: res.artist || artist,
        tracks: res.tracks || [],
        albums: res.albums || [],
      })
    } catch {
      toast.error('No se pudo cargar el perfil del artista.')
    } finally {
      setArtistLoading(false)
    }
  }

  const handleSelectPlaylist = async (playlistId: string) => {
    if (playlistId === 'liked') {
      navigate('liked')
      return
    }
    setSelectedPlaylistId(playlistId)
    navigate('playlist')
    try {
      const res = await request<{ success: boolean; data?: { playlist?: UserPlaylist } }>(
        `/api/music/library/${activeGuild.id}/playlists/${playlistId}`,
      )
      if (res?.data?.playlist) setSelectedPlaylist(res.data.playlist)
    } catch {
      setBanner('No pude cargar esa playlist.')
    }
  }

  const handleCreatePlaylist = async (name: string) => {
    try {
      await request('/api/playlist/create', {
        method: 'POST',
        csrfToken,
        body: { name },
      })
      toast.success(`Playlist "${name}" creada`)
      await loadLibrary()
    } catch {
      setBanner('No pude crear la playlist.')
      toast.error('No pude crear la playlist.')
    }
  }

  const handleAddToPlaylist = async (playlistId: string, track: Track) => {
    setPlaylistPickerTrack(null)
    try {
      await request('/api/playlist/add', {
        method: 'POST',
        csrfToken,
        body: { playlistId, tracks: [track] },
      })
      setBanner(`"${track.title}" añadida a la playlist.`)
      await loadLibrary()
    } catch {
      setBanner('No se pudo añadir la canción a la playlist.')
    }
  }

  const handlePlayLiked = async () => {
    const targetVoice = state?.voiceChannelId || selectedVoiceId
    if (!targetVoice) {
      setBanner('Selecciona un canal de voz para reproducir tus favoritos.')
      return
    }
    try {
      const res = await request<{ success: boolean; data?: { state?: PlayerState } }>(
        `/api/music/liked/play/${activeGuild.id}`,
        {
          method: 'POST',
          csrfToken,
          body: { voiceChannelId: targetVoice },
        },
      )
      if (res?.data?.state) realMusic.applyState(res.data.state, activeGuild.id)
      else void realMusic.refresh(activeGuild.id)
      navigate('queue')
    } catch {
      setBanner('No se pudieron reproducir tus favoritos.')
    }
  }

  const upcomingQueue = useMemo(() => {
    const rows = state?.queue || []
    return rows.filter((row) => (row.pos ?? 0) > 0)
  }, [state?.queue])

  const activePlaylists = useMemo(
    () => (library?.playlists || []).filter((pl) => pl.id !== 'liked' && !pl.automatic),
    [library?.playlists]
  )
  const activeLibrary = library
  const accentRgb = useArtworkColor(safeImageUrl(state?.active ? state.current?.artworkUrl : null))

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#0a0a0c] text-zinc-100">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <MusicSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          user={user}
          guilds={guilds}
          activeGuild={activeGuild}
          onSelectGuild={onSelectGuild}
          voiceChannels={voiceChannels}
          activeVoiceId={state?.voiceChannelId || selectedVoiceId}
          activeView={activeView}
          selectedPlaylistId={selectedPlaylistId}
          queueCount={state?.queueTotal ?? upcomingQueue.length}
          playlists={activePlaylists}
          onNavigate={navigate}
          onSelectPlaylist={handleSelectPlaylist}
          onCreatePlaylist={handleCreatePlaylist}
          onOpenServerSettings={() => setServerSettingsOpen(true)}
          onBackToPanel={onBackToPanel}
          onLogout={onLogout}
        />

        <div
          style={{
            backgroundImage: state?.active
              ? `radial-gradient(ellipse at 18% 0%, rgba(${accentRgb}, 0.17) 0%, rgba(16, 16, 20, 0) 58%)`
              : undefined,
          }}
          className="flex min-w-0 flex-1 flex-col bg-[#0a0a0c] transition-[background-image] duration-700"
        >
          <header className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-2.5 sm:px-5 xl:flex-nowrap">
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={!canGoBack}
                onClick={() => setHistoryIdx((i) => Math.max(0, i - 1))}
                aria-label="Atrás"
                className="rounded-full bg-black/40 p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!canGoForward}
                onClick={() => setHistoryIdx((i) => Math.min(viewHistory.length - 1, i + 1))}
                aria-label="Adelante"
                className="rounded-full bg-black/40 p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('home')}
                aria-label="Inicio musical"
                className="ml-0.5 rounded-full bg-black/40 p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <Home className="h-4 w-4" />
              </button>
            </div>

            <div ref={searchBoxRef} className="relative min-w-0 flex-1">
              <form
                onSubmit={handleSearch}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-[#121216] py-1.5 pl-3.5 pr-1.5 transition focus-within:border-rose-500/60"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-rose-400" />
                ) : (
                  <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                )}
                <input
                  type="text"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="¿Qué quieres escuchar?"
                  className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:text-sm"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="rounded-full p-1 text-zinc-500 transition hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <CustomSelect
                  variant="pill"
                  align="right"
                  iconOnly
                  searchable={false}
                  ariaLabel="Plataforma de búsqueda"
                  value={source}
                  onChange={(val) => setSource(val as SearchSource)}
                  menuClassName="w-52"
                  options={SOURCE_OPTIONS.map((opt) => ({
                    value: opt.id,
                    label: opt.label,
                    triggerIcon: <PlatformIcon source={opt.id} className="h-4 w-4 text-zinc-200" />,
                    icon: (
                      <PlatformIcon
                        source={opt.id}
                        className={`h-4 w-4 transition ${
                          source === opt.id ? 'text-rose-400' : 'text-zinc-400'
                        }`}
                      />
                    ),
                  }))}
                />
              </form>

              {searchFocused &&
              (query.trim().length >= 2 || searchHistory.length > 0) ? (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-white/10 bg-[#121218]/98 p-2 shadow-2xl backdrop-blur-xl">
                  {query.trim().length >= 2 ? (
                    <div>
                      <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        <span>Sugerencias rápidas</span>
                        {instantLoading ? <Loader2 className="h-3 w-3 animate-spin text-rose-400" /> : null}
                      </div>
                      {instantTracks.length > 0 ? (
                        <div className="mt-1 space-y-0.5">
                          {instantTracks.map((t, i) => {
                            const art = safeImageUrl(t.artworkUrl)
                            return (
                              <button
                                key={`${t.uri || t.title}-${i}`}
                                type="button"
                                onClick={() => {
                                  setSearchFocused(false)
                                  void playOrAddUri(t.uri, t.title, t)
                                }}
                                className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/[0.06]"
                              >
                                {art ? (
                                  <img src={art} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                                ) : (
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-zinc-800 text-zinc-500">
                                    <Disc3 className="h-3.5 w-3.5" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-medium text-white">{t.title}</p>
                                  <p className="flex items-center gap-1 truncate text-[11px] text-zinc-400">
                                    {t.sourceName ? <PlatformIcon source={t.sourceName} className="h-3 w-3 shrink-0" /> : null}
                                    <span className="truncate">{t.author}</span>
                                  </p>
                                </div>
                                <Play className="h-3.5 w-3.5 shrink-0 fill-current text-rose-400 opacity-0 transition group-hover:opacity-100" />
                              </button>
                            )
                          })}
                        </div>
                      ) : !instantLoading ? (
                        <p className="px-2 py-2 text-xs text-zinc-500">Presiona Enter para buscar «{query.trim()}»</p>
                      ) : null}
                    </div>
                  ) : null}

                  {searchHistory.length > 0 && query.trim().length < 2 ? (
                    <div>
                      <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        <span>Búsquedas recientes</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchHistory([])
                            try {
                              localStorage.removeItem('obey_music_search_history')
                            } catch {}
                          }}
                          className="text-zinc-500 transition hover:text-rose-400"
                        >
                          Limpiar
                        </button>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        {searchHistory.map((item) => (
                          <div
                            key={item}
                            className="group flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs text-zinc-200 transition hover:bg-white/[0.06]"
                          >
                            <button
                              type="button"
                              onClick={() => void runSearch(item)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                              <span className="truncate">{item}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSearchHistoryItem(item)}
                              aria-label={`Eliminar ${item}`}
                              className="rounded p-1 text-zinc-500 opacity-0 transition hover:text-white group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {voiceChannels.length > 0 ? (
                <div className="max-w-[115px] 2xl:max-w-[155px]">
                  <CustomSelect
                    variant="pill"
                    align="right"
                    ariaLabel="Canal de voz"
                    value={selectedVoiceId}
                    onChange={setSelectedVoiceId}
                    leadingIcon={<Volume2 className="h-3.5 w-3.5 text-rose-400" />}
                    menuClassName="w-60 sm:w-64"
                    options={voiceChannels.map((ch) => ({
                      value: ch.id,
                      label: ch.name,
                      badge: `${ch.members}`,
                    }))}
                  />
                </div>
              ) : null}

              <NodeSwitcher
                guildId={activeGuild.id}
                csrfToken={csrfToken}
                state={state}
                onNodeChanged={() => void realMusic.refresh()}
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setActivityOpen((prev) => !prev)}
                  title={`Actividad de la sesión (${activityFeed.length})`}
                  aria-label="Actividad de la sesión"
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  {activityFeed.length > 0 ? (
                    <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
                  ) : null}
                </button>
                {activityOpen ? (
                  <div className="absolute right-0 top-10 z-40 w-80 rounded-2xl border border-white/10 bg-[#141419] p-3 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Actividad de la sesión</span>
                      <button
                        type="button"
                        onClick={() => setActivityOpen(false)}
                        className="rounded p-0.5 text-zinc-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {activityFeed.length === 0 ? (
                      <p className="py-4 text-center text-xs text-zinc-500">
                        Los cambios en vivo de la sesión aparecerán aquí.
                      </p>
                    ) : (
                      <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                        {activityFeed.map((item) => (
                          <div key={item.id} className="rounded-lg bg-white/[0.03] px-2.5 py-2 text-xs">
                            <p className="text-zinc-200">{item.text}</p>
                            <p className="mt-0.5 text-[10px] tabular-nums text-zinc-500">{item.time}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => realMusic.reconnect()}
                title={connection === 'live' ? 'Conectado en vivo (clic para reconectar)' : 'Reconectar sesión en vivo'}
                aria-label="Estado de conexión en tiempo real"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10"
              >
                <Activity
                  className={`h-3.5 w-3.5 ${
                    connection === 'live'
                      ? 'text-emerald-400'
                      : connection === 'ready'
                        ? 'text-sky-400'
                        : connection === 'loading'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                  }`}
                />
              </button>
            </div>
          </header>

          {banner ? (
            <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-200 sm:mx-6">
              <span>{banner}</span>
              <button type="button" onClick={() => setBanner(null)} className="font-semibold hover:text-white">
                Cerrar
              </button>
            </div>
          ) : null}

          <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
            {activeView === 'queue' ? (
              <QueueView
                state={state}
                upcoming={upcomingQueue}
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onJump={(pos) => void handleAction('jump', pos)}
                onMove={(from, to) => void handleAction('move', { from, to })}
                onRemove={(pos) => void handleAction('remove', pos)}
                onClear={() => void handleAction('clearqueue')}
                onExplore={() => navigate('home')}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'search' ? (
              <SearchResultsView
                query={query}
                searching={searching}
                result={searchResult}
                tab={searchTab}
                onTabChange={setSearchTab}
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPreviewAlbum={handlePreviewAlbum}
                onOpenArtist={handleOpenArtist}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'artist' && artistProfile ? (
              <ArtistDetailView
                profile={artistProfile}
                loading={artistLoading}
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPreviewAlbum={handlePreviewAlbum}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'album' && albumDetail ? (
              <AlbumDetailView
                detail={albumDetail}
                loading={albumLoading}
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'home' ? (
              <HomeDiscoveryView
                recent={activeLibrary?.recent || state?.history || []}
                recommendations={recommendations}
                recommendationBasis={recommendationBasis}
                discover={discover}
                discoverLoading={discoverLoading}
                activeGenreId={discoverGenreId}
                topTracks={activeLibrary?.topTracks || []}
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPickPlaylist={setPlaylistPickerTrack}
                onSelectGenre={(genreId) => void handleSelectDiscoverGenre(genreId)}
                onOpenAlbum={(album) => void handlePreviewAlbum(album)}
                onOpenArtist={(artist) => void handleOpenArtist(artist)}
              />
            ) : null}

            {activeView === 'history' ? (
              <TrackCollectionView
                title="Escuchado recientemente"
                subtitle="Tus últimas pistas reproducidas en OBEY"
                tracks={activeLibrary?.recent || state?.history || []}
                emptyText="Todavía no hay historial de reproducción."
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'liked' ? (
              <TrackCollectionView
                title="Canciones que te gustan"
                subtitle={`${activeLibrary?.liked.length || 0} pistas guardadas`}
                tracks={activeLibrary?.liked || []}
                emptyText="Marca canciones con ❤️ para guardarlas aquí."
                primaryAction={
                  (activeLibrary?.liked.length || 0) > 0
                    ? { label: 'Reproducir favoritos', onClick: () => void handlePlayLiked() }
                    : undefined
                }
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}

            {activeView === 'playlist' ? (
              <TrackCollectionView
                title={selectedPlaylist?.name || 'Playlist'}
                subtitle={`${selectedPlaylist?.tracks?.length || 0} canciones`}
                tracks={selectedPlaylist?.tracks || []}
                emptyText="Esta playlist está vacía."
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={playOrAddUri}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            ) : null}
            </motion.div>
          </main>
        </div>

        <AnimatePresence initial={false}>
          {rightPanelOpen ? (
            <motion.div
              key="now-playing-panel"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="flex h-full"
            >
              <NowPlayingPanel
                guildId={activeGuild.id}
                state={state}
                elapsed={elapsed}
                isLiked={isTrackLiked(state?.current)}
                lyrics={lyrics}
                lyricsLoading={lyricsLoading}
                onToggleLike={() => {
                  if (state?.current) void toggleLike(state.current)
                }}
                onSeek={(posMs) => void handleAction('seek', posMs)}
                onJump={(pos) => void handleAction('jump', pos)}
                onOpenFullLyrics={() => setLyricsOpen(true)}
                onOpenArtist={(artistName, artistUrl) => {
                  if (artistUrl) {
                    void handleOpenArtist({ name: artistName, title: artistName, uri: artistUrl })
                  } else {
                    void runSearch(artistName)
                    setSearchTab('artists')
                  }
                }}
                onOpenQueue={() => navigate('queue')}
                onClose={() => setRightPanelOpen(false)}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Add to playlist modal */}
      <AnimatePresence>
        {playlistPickerTrack ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.15 }}
              className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#15151c] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Añadir a playlist</h3>
                <button
                  type="button"
                  onClick={() => setPlaylistPickerTrack(null)}
                  className="rounded p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 truncate text-xs text-zinc-400">{playlistPickerTrack.title}</p>
              <div className="mt-4 space-y-1.5">
                {activePlaylists.length === 0 ? (
                  <p className="text-xs text-zinc-500">Crea primero una playlist con el botón + de la barra izquierda.</p>
                ) : (
                  activePlaylists.map((pl) => {
                    const id = pl.id || pl._id || pl.name
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => void handleAddToPlaylist(id, playlistPickerTrack)}
                        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left text-xs font-medium text-white hover:bg-white/10"
                      >
                        <span>{pl.name}</span>
                        <Plus className="h-3.5 w-3.5 text-rose-400" />
                      </button>
                    )
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Album preview modal */}
      <AnimatePresence>
        {albumPreview ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.15 }}
              className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#15151c] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">{albumPreview.title}</h3>
                <button
                  type="button"
                  onClick={() => setAlbumPreview(null)}
                  className="rounded p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <TrackRows
                tracks={albumPreview.tracks}
                emptyText="Sin pistas en este álbum."
                isLiked={isTrackLiked}
                onToggleLike={toggleLike}
                onPlayUri={(u, l, t) => {
                  void playOrAddUri(u, l, t)
                  setAlbumPreview(null)
                }}
                onPickPlaylist={setPlaylistPickerTrack}
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {lyricsOpen ? (
          <LyricsModal
            state={state}
            elapsed={elapsed}
            pending={pending}
            isLiked={isTrackLiked(state?.current)}
            lyrics={lyrics}
            lyricsLoading={lyricsLoading}
            onToggleLike={() => {
              if (state?.current) void toggleLike(state.current)
            }}
            onAction={handleAction}
            onClose={() => setLyricsOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      {/* Quick Server Settings Modal (Kennyy-style) */}
      <AnimatePresence>
        {serverSettingsOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setServerSettingsOpen(false)
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              role="dialog"
              aria-modal="true"
              aria-label={`Configuración de ${activeGuild.name}`}
              className="relative flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111116] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                    Configuración del servidor
                  </p>
                  <h2 className="text-base font-bold text-white">{activeGuild.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setServerSettingsOpen(false)}
                  aria-label="Cerrar configuración del servidor"
                  className="rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                <ServerSettingsModule guildId={activeGuild.id} csrfToken={csrfToken} />
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <PlayerDock
        state={state}
        elapsed={elapsed}
        pending={pending}
        isLiked={isTrackLiked(state?.current)}
        rightPanelOpen={rightPanelOpen}
        lyricsOpen={lyricsOpen}
        onToggleRightPanel={() => setRightPanelOpen((prev) => !prev)}
        onToggleLyrics={() => setLyricsOpen((prev) => !prev)}
        onOpenQueue={() => navigate('queue')}
        onToggleLike={() => {
          if (state?.current) void toggleLike(state.current)
        }}
        onAction={handleAction}
      />

      {/* Mobile Bottom Tab Bar (Beatra / Rythm style) */}
      <nav
        aria-label="Navegación móvil del estudio"
        className="grid grid-cols-4 border-t border-white/10 bg-[#0d0d12]/95 px-2 py-1.5 backdrop-blur-xl md:hidden"
      >
        {(
          [
            { id: 'home', label: 'Inicio', icon: Home },
            { id: 'queue', label: 'Cola', icon: ListMusic },
            { id: 'search', label: 'Buscar', icon: Search },
            { id: 'liked', label: 'Me gusta', icon: Heart },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon
          const active = activeView === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition ${
                active ? 'text-rose-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${active && tab.id === 'liked' ? 'fill-current' : ''}`} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function QueueView({
  state,
  upcoming,
  isLiked,
  onToggleLike,
  onJump,
  onMove,
  onRemove,
  onClear,
  onExplore,
  onPickPlaylist,
}: {
  state: PlayerState | null
  upcoming: Track[]
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onJump: (pos: number) => void
  onMove: (from: number, to: number) => void
  onRemove: (pos: number) => void
  onClear: () => void
  onExplore: () => void
  onPickPlaylist: (t: Track) => void
}) {
  const [draggedPos, setDraggedPos] = useState<number | null>(null)
  const [dropTargetPos, setDropTargetPos] = useState<number | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    track: Track
    pos: number
    x: number
    y: number
  } | null>(null)

  useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('click', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Cola de reproducción</h1>
          <p className="text-xs text-zinc-400">
            {upcoming.length > 0
              ? `${upcoming.length} ${upcoming.length === 1 ? 'pista en espera' : 'pistas en espera'} · Arrastra para reordenar o haz clic derecho`
              : 'No hay canciones en espera'}
          </p>
        </div>
        {upcoming.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-rose-500/15 hover:text-rose-300"
          >
            Vaciar cola
          </button>
        ) : null}
      </div>

      {upcoming.length === 0 && !state?.active ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] py-20 text-center">
          <ListMusic className="mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-sm font-semibold text-zinc-200">La cola está vacía</p>
          <p className="mt-1 max-w-sm text-xs text-zinc-500">
            Usa el buscador de arriba o explora tus favoritos para empezar a reproducir música en Discord.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-4 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-400"
          >
            Explorar música
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black/20">
          <div className="grid grid-cols-[54px_1fr_130px_65px_144px] items-center gap-3 border-b border-white/10 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 max-sm:grid-cols-[42px_1fr_96px]">
            <span>#</span>
            <span>Título</span>
            <span className="max-sm:hidden">Añadido por</span>
            <span className="text-right max-sm:hidden">Duración</span>
            <span className="text-right">Acciones</span>
          </div>

          {upcoming.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-zinc-500">
              Solo está sonando la canción actual. Busca otra arriba para añadirla a la cola.
            </div>
          ) : (
            upcoming.map((track, idx) => {
              const pos = track.pos || idx + 1
              const art = safeImageUrl(track.artworkUrl)
              const liked = isLiked(track)
              const isDragging = draggedPos === pos
              const isDropTarget = dropTargetPos === pos && draggedPos !== null && draggedPos !== pos
              return (
                <div
                  key={`${track.uri || track.title}-${pos}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedPos(pos)
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', String(pos))
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dropTargetPos !== pos) setDropTargetPos(pos)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const from = draggedPos
                    setDraggedPos(null)
                    setDropTargetPos(null)
                    if (from !== null && from !== pos) {
                      onMove(from, pos)
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedPos(null)
                    setDropTargetPos(null)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    const menuW = 200
                    const menuH = 210
                    const x = Math.min(e.clientX, window.innerWidth - menuW - 12)
                    const y = Math.min(e.clientY, window.innerHeight - menuH - 12)
                    setContextMenu({ track, pos, x, y })
                  }}
                  className={`group grid grid-cols-[54px_1fr_130px_65px_144px] items-center gap-3 border-b border-white/5 px-4 py-2.5 text-sm transition last:border-0 hover:bg-white/[0.04] max-sm:grid-cols-[42px_1fr_96px] ${
                    isDragging ? 'opacity-40' : ''
                  } ${isDropTarget ? 'border-t-2 border-t-rose-500 bg-rose-500/10' : ''}`}
                >
                  <div className="flex items-center gap-1.5">
                    <GripVertical className="h-3.5 w-3.5 cursor-grab text-zinc-600 opacity-0 transition group-hover:opacity-100" />
                    <button
                      type="button"
                      onClick={() => onJump(pos)}
                      title="Saltar a esta canción"
                      className="text-left text-xs tabular-nums text-zinc-500 group-hover:text-rose-400"
                    >
                      {pos}
                    </button>
                  </div>
                  <div className="flex min-w-0 items-center gap-3">
                    {art ? (
                      <img src={art} alt={track.title} className="h-9 w-9 shrink-0 rounded object-cover" />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-zinc-800 text-zinc-500">
                        <Disc3 className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-100">{track.title}</p>
                      <p className="truncate text-xs text-zinc-400">{track.author}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 truncate text-xs text-zinc-400 max-sm:hidden">
                    {safeImageUrl(track.requesterAvatar) ? (
                      <img
                        src={safeImageUrl(track.requesterAvatar)!}
                        alt={track.requester || 'Usuario'}
                        className="h-4 w-4 shrink-0 rounded-full object-cover"
                      />
                    ) : null}
                    <span className="truncate">{track.requester || 'Web'}</span>
                  </span>
                  <span className="text-right text-xs tabular-nums text-zinc-400 max-sm:hidden">
                    {formatDuration(track.length, track.isStream)}
                  </span>
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMove(pos, pos - 1)}
                      title="Subir en la cola"
                      aria-label="Subir en la cola"
                      className="rounded p-1 text-zinc-500 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === upcoming.length - 1}
                      onClick={() => onMove(pos, pos + 1)}
                      title="Bajar en la cola"
                      aria-label="Bajar en la cola"
                      className="rounded p-1 text-zinc-500 hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPickPlaylist(track)}
                      title="Añadir a playlist"
                      aria-label="Añadir a playlist"
                      className="rounded p-1 text-zinc-500 hover:text-white"
                    >
                      <ListPlus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleLike(track)}
                      aria-label="Favorito"
                      className={`rounded p-1 ${liked ? 'text-rose-500' : 'text-zinc-500 hover:text-white'}`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        const rect = e.currentTarget.getBoundingClientRect()
                        setContextMenu({
                          track,
                          pos,
                          x: Math.min(rect.left - 150, window.innerWidth - 212),
                          y: Math.min(rect.bottom + 6, window.innerHeight - 220),
                        })
                      }}
                      title="Más opciones"
                      aria-label="Más opciones"
                      className="rounded p-1 text-zinc-500 hover:text-white"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {contextMenu ? (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-48 overflow-hidden rounded-xl border border-white/10 bg-[#181820] p-1.5 shadow-2xl"
        >
          <button
            type="button"
            onClick={() => {
              onJump(contextMenu.pos)
              setContextMenu(null)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <Play className="h-3.5 w-3.5 text-rose-400" />
            Reproducir ahora
          </button>
          {contextMenu.pos > 1 ? (
            <button
              type="button"
              onClick={() => {
                onMove(contextMenu.pos, 1)
                setContextMenu(null)
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              <ArrowUp className="h-3.5 w-3.5 text-zinc-400" />
              Mover al siguiente
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              onPickPlaylist(contextMenu.track)
              setContextMenu(null)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <ListPlus className="h-3.5 w-3.5 text-zinc-400" />
            Añadir a playlist
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleLike(contextMenu.track)
              setContextMenu(null)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <Heart className={`h-3.5 w-3.5 ${isLiked(contextMenu.track) ? 'fill-current text-rose-500' : 'text-zinc-400'}`} />
            {isLiked(contextMenu.track) ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => {
              onRemove(contextMenu.pos)
              setContextMenu(null)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Quitar de la cola
          </button>
        </div>
      ) : null}
    </div>
  )
}

function SearchResultsView({
  query,
  searching,
  result,
  tab,
  onTabChange,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPreviewAlbum,
  onOpenArtist,
  onPickPlaylist,
}: {
  query: string
  searching: boolean
  result: SearchResponse | null
  tab: SearchTab
  onTabChange: (t: SearchTab) => void
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPreviewAlbum: (album: SearchAlbum) => void
  onOpenArtist: (artist: SearchArtist) => void
  onPickPlaylist: (t: Track) => void
}) {
  const tracks = result?.tracks || result?.results || []
  const albums = result?.albums || []
  const artists = result?.artists || []

  return (
    <div>
      <h1 className="text-2xl font-bold text-white">
        {query ? `Resultados para "${query}"` : 'Explorar música'}
      </h1>

      <div className="mt-4 flex gap-6 border-b border-white/10 text-sm">
        {(
          [
            ['tracks', `Canciones (${tracks.length})`],
            ['albums', `Álbumes (${albums.length})`],
            ['artists', `Artistas (${artists.length})`],
          ] as Array<[SearchTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabChange(id)}
            className={`relative pb-2.5 font-medium transition ${
              tab === id ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {label}
            {tab === id ? (
              <motion.span
                layoutId="search-tab-underline"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-rose-500"
              />
            ) : null}
          </button>
        ))}
      </div>

      {searching ? (
        <div className="flex items-center gap-2 py-12 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Buscando en los proveedores…
        </div>
      ) : null}

      {!searching && tab === 'tracks' ? (
        tracks.length > 0 ? (
          <div className="mt-5 space-y-6">
            {/* Spotify-style Top Result + Top Songs grid */}
            <div className="grid gap-5 lg:grid-cols-[minmax(260px,340px)_1fr]">
              <div className="flex flex-col">
                <h2 className="mb-3 text-base font-bold text-white">Mejor resultado</h2>
                {(() => {
                  const topArtist = artists[0]
                  const topTrack = tracks[0]
                  const useArtist = Boolean(
                    topArtist &&
                      query.trim() &&
                      (topArtist.name || topArtist.title || '').toLowerCase() === query.trim().toLowerCase(),
                  )
                  const art = safeImageUrl(useArtist ? topArtist?.artworkUrl : topTrack.artworkUrl)
                  const title = useArtist ? topArtist?.name || topArtist?.title || '' : topTrack.title
                  const sub = useArtist ? 'Artista' : `${topTrack.author}`
                  const sourceName = useArtist ? topArtist?.sourceName : topTrack.sourceName
                  return (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        useArtist && topArtist
                          ? onOpenArtist(topArtist)
                          : onPlayUri(topTrack.uri, topTrack.title, topTrack)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (useArtist && topArtist) onOpenArtist(topArtist)
                          else onPlayUri(topTrack.uri, topTrack.title, topTrack)
                        }
                      }}
                      className="group relative flex flex-1 cursor-pointer flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:bg-white/[0.08]"
                    >
                      <div>
                        {art ? (
                          <img
                            src={art}
                            alt={title}
                            className={`h-24 w-24 object-cover shadow-xl ${useArtist ? 'rounded-full' : 'rounded-xl'}`}
                          />
                        ) : (
                          <div
                            className={`flex h-24 w-24 items-center justify-center bg-zinc-800 text-zinc-500 ${useArtist ? 'rounded-full' : 'rounded-xl'}`}
                          >
                            <Disc3 className="h-10 w-10" />
                          </div>
                        )}
                        <h3 className="mt-4 truncate text-2xl font-extrabold text-white">{title}</h3>
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-300">
                          {sourceName ? <PlatformIcon source={sourceName} className="h-3.5 w-3.5" /> : null}
                          <span className="truncate">{sub}</span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
                            {useArtist ? 'Artista' : 'Canción'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onPlayUri(useArtist ? topArtist?.uri : topTrack.uri, title, useArtist ? undefined : topTrack)
                        }}
                        aria-label={`Reproducir ${title}`}
                        className="absolute bottom-5 right-5 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-xl shadow-rose-500/30 transition hover:scale-105 hover:bg-rose-400 group-hover:translate-y-0 group-hover:opacity-100"
                      >
                        <Play className="h-5 w-5 fill-current" />
                      </button>
                    </div>
                  )
                })()}
              </div>

              <div>
                <h2 className="mb-2 text-base font-bold text-white">Canciones</h2>
                <TrackRows
                  tracks={tracks.slice(0, 4)}
                  emptyText=""
                  isLiked={isLiked}
                  onToggleLike={onToggleLike}
                  onPlayUri={onPlayUri}
                  onPickPlaylist={onPickPlaylist}
                />
              </div>
            </div>

            {tracks.length > 4 ? (
              <div>
                <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                  Más resultados
                </h2>
                <TrackRows
                  tracks={tracks.slice(4)}
                  emptyText=""
                  isLiked={isLiked}
                  onToggleLike={onToggleLike}
                  onPlayUri={onPlayUri}
                  onPickPlaylist={onPickPlaylist}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <TrackRows
            tracks={tracks}
            emptyText="No encontramos canciones para esa búsqueda."
            isLiked={isLiked}
            onToggleLike={onToggleLike}
            onPlayUri={onPlayUri}
            onPickPlaylist={onPickPlaylist}
          />
        )
      ) : null}

      {!searching && tab === 'albums' ? <AlbumGrid albums={albums} onPreviewAlbum={onPreviewAlbum} /> : null}

      {!searching && tab === 'artists' ? (
        <ArtistGrid artists={artists} onOpenArtist={onOpenArtist} onPlayUri={onPlayUri} />
      ) : null}
    </div>
  )
}

function HomeDiscoveryView({
  recent,
  recommendations,
  recommendationBasis,
  discover,
  discoverLoading,
  activeGenreId,
  topTracks,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPickPlaylist,
  onSelectGenre,
  onOpenAlbum,
  onOpenArtist,
}: {
  recent: Track[]
  recommendations: Track[]
  recommendationBasis: 'personal' | 'guild_history' | 'none'
  discover: DiscoverCatalog | null
  discoverLoading: boolean
  activeGenreId: string
  topTracks: Track[]
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPickPlaylist: (t: Track) => void
  onSelectGenre: (genreId: string) => void
  onOpenAlbum: (album: SearchAlbum) => void
  onOpenArtist: (artist: SearchArtist) => void
}) {
  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'
  const liveTracks = discover?.tracks || []
  const liveAlbums = discover?.albums || []
  const liveArtists = discover?.artists || []
  const liveGenres = discover?.genres || []
  const moreRecommendations = recommendations.slice(3)

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {greeting}
            </h1>
            <p className="mt-0.5 text-xs text-zinc-400">
              Retoma lo que estabas escuchando o explora lanzamientos en vivo
            </p>
          </div>
          {recent.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-zinc-300">
              <Clock className="h-3.5 w-3.5 text-rose-400" />
              Recientes
            </span>
          ) : null}
        </div>
        {recent.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {recent.slice(0, 8).map((track, idx) => {
              const art = safeImageUrl(track.artworkUrl)
              return (
                <button
                  key={`${track.uri || track.title}-${idx}`}
                  type="button"
                  onClick={() => onPlayUri(track.uri, track.title, track)}
                  className="group flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.04] p-2.5 text-left transition hover:bg-white/[0.09]"
                >
                  {art ? (
                    <img src={art} alt={track.title} className="h-12 w-12 shrink-0 rounded-lg object-cover shadow" />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                      <Disc3 className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{track.title}</p>
                    <p className="truncate text-[11px] text-zinc-400">{track.author}</p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-md transition group-hover:opacity-100">
                    <Play className="h-3.5 w-3.5 fill-current" />
                  </span>
                </button>
              )
            })}
          </div>
        ) : null}
      </section>

      {recommendations.length > 0 ? (
        <section>
          <div className="mb-3">
            <h2 className="text-lg font-bold text-white">Para seguir escuchando</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {recommendationBasis === 'personal' ? 'Inspirado en tus Me gusta y escuchas recientes' : 'Inspirado en lo que escucha este servidor'}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {recommendations.slice(0, 3).map((track, idx) => {
              const art = safeImageUrl(track.artworkUrl)
              return (
                <motion.button
                  key={`${track.uri || track.title}-rythm-${idx}`}
                  type="button"
                  onClick={() => onPlayUri(track.uri, track.title, track)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, delay: idx * 0.06 }}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  className="group relative aspect-[16/11] overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 text-left shadow-lg transition-colors hover:border-rose-400/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-400"
                >
                  {art ? (
                    <img
                      src={art}
                      alt={track.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-800 text-zinc-500">
                      <Disc3 className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black via-black/80 to-transparent px-4 pb-4 pt-12">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">{track.title}</p>
                      <p className="truncate text-xs text-zinc-300">{track.author}</p>
                    </div>
                  </div>
                  <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </motion.button>
              )
            })}
          </div>
        </section>
      ) : null}

      {moreRecommendations.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-rose-400" />
              <h2 className="text-lg font-bold text-white">{recommendationBasis === 'personal' ? 'Descubrimientos para ti' : 'Descubrimientos para este servidor'}</h2>
            </div>
            <span className="text-[11px] text-zinc-500">{moreRecommendations.length} pistas</span>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {moreRecommendations.slice(0, 10).map((track, idx) => {
              const art = safeImageUrl(track.artworkUrl)
              const liked = isLiked(track)
              return (
                <div
                  key={`${track.uri || track.title}-${idx}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onPlayUri(track.uri, track.title, track)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onPlayUri(track.uri, track.title, track)
                    }
                  }}
                  className="group cursor-pointer rounded-xl border border-white/5 bg-white/[0.03] p-3 transition hover:bg-white/[0.08]"
                >
                  <div className="relative overflow-hidden rounded-lg bg-zinc-900">
                    {art ? (
                      <img
                        src={art}
                        alt={track.title}
                        className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex aspect-square w-full items-center justify-center text-zinc-500">
                        <Disc3 className="h-8 w-8" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onPlayUri(track.uri, track.title, track)
                      }}
                      aria-label={`Reproducir ${track.title}`}
                      className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition hover:scale-105 hover:bg-rose-400 group-hover:translate-y-0 group-hover:opacity-100"
                    >
                      <Play className="h-4 w-4 fill-current" />
                    </button>
                  </div>
                  <p className="mt-2.5 truncate text-xs font-semibold text-white">{track.title}</p>
                  <div className="mt-1 flex items-center justify-between gap-1.5">
                    <p className="flex min-w-0 items-center gap-1 truncate text-[11px] text-zinc-400">
                      {track.sourceName ? (
                        <PlatformIcon source={track.sourceName} className="h-3 w-3 shrink-0" />
                      ) : null}
                      <span className="truncate">{track.author}</span>
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleLike(track)
                        }}
                        aria-label="Favorito"
                        className={`rounded p-1 ${liked ? 'text-rose-500' : 'text-zinc-400 hover:text-white'}`}
                      >
                        <Heart className={`h-3 w-3 ${liked ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onPickPlaylist(track)
                        }}
                        aria-label="Añadir a playlist"
                        className="rounded p-1 text-zinc-400 hover:text-white"
                      >
                        <ListPlus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {liveGenres.length > 0 || liveTracks.length > 0 || discoverLoading ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-rose-400" />
              <h2 className="text-lg font-bold text-white">Tendencias en vivo</h2>
              {discoverLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" /> : null}
            </div>
            {liveGenres.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectGenre('0')}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    activeGenreId === '0'
                      ? 'bg-rose-500 text-white'
                      : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  Global
                </button>
                {liveGenres.slice(0, 7).map((genre) => (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => onSelectGenre(genre.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      activeGenreId === genre.id
                        ? 'bg-rose-500 text-white'
                        : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {genre.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {liveTracks.length > 0 ? (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {liveTracks.slice(0, 10).map((track, idx) => {
                const art = safeImageUrl(track.artworkUrl)
                const liked = isLiked(track)
                return (
                  <div
                    key={`${track.uri || track.title}-chart-${idx}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayUri(track.uri, track.title, track)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onPlayUri(track.uri, track.title, track)
                      }
                    }}
                    className="group cursor-pointer rounded-xl border border-white/5 bg-white/[0.03] p-3 transition hover:bg-white/[0.08]"
                  >
                    <div className="relative overflow-hidden rounded-lg bg-zinc-900">
                      {art ? (
                        <img
                          src={art}
                          alt={track.title}
                          className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center text-zinc-500">
                          <Disc3 className="h-8 w-8" />
                        </div>
                      )}
                      <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onPlayUri(track.uri, track.title, track)
                        }}
                        aria-label={`Reproducir ${track.title}`}
                        className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition hover:scale-105 hover:bg-rose-400 group-hover:translate-y-0 group-hover:opacity-100"
                      >
                        <Play className="h-4 w-4 fill-current" />
                      </button>
                    </div>
                    <p className="mt-2.5 truncate text-xs font-semibold text-white">{track.title}</p>
                    <div className="mt-1 flex items-center justify-between gap-1.5">
                      <p className="flex min-w-0 items-center gap-1 truncate text-[11px] text-zinc-400">
                        {track.sourceName ? (
                          <PlatformIcon source={track.sourceName} className="h-3 w-3 shrink-0" />
                        ) : null}
                        <span className="truncate">{track.author}</span>
                      </p>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToggleLike(track)
                          }}
                          aria-label="Favorito"
                          className={`rounded p-1 ${liked ? 'text-rose-500' : 'text-zinc-400 hover:text-white'}`}
                        >
                          <Heart className={`h-3 w-3 ${liked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onPickPlaylist(track)
                          }}
                          aria-label="Añadir a playlist"
                          className="rounded p-1 text-zinc-400 hover:text-white"
                        >
                          <ListPlus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
        </section>
      ) : null}

      {liveAlbums.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Disc3 className="h-4 w-4 text-rose-400" />
            <h2 className="text-lg font-bold text-white">Álbumes populares en Deezer</h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {liveAlbums.slice(0, 10).map((album, idx) => {
              const art = safeImageUrl(album.artworkUrl)
              return (
                <button
                  key={`${album.uri}-${idx}`}
                  type="button"
                  onClick={() => onOpenAlbum(album)}
                  className="group rounded-xl border border-white/5 bg-white/[0.03] p-3 text-left transition hover:bg-white/[0.08]"
                >
                  <div className="relative overflow-hidden rounded-lg bg-zinc-900">
                    {art ? (
                      <img
                        src={art}
                        alt={album.title}
                        className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex aspect-square w-full items-center justify-center text-zinc-500">
                        <Disc3 className="h-8 w-8" />
                      </div>
                    )}
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition group-hover:translate-y-0 group-hover:opacity-100">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                  </div>
                  <p className="mt-2.5 truncate text-xs font-semibold text-white">{album.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-400">{album.author}</p>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      {liveArtists.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-rose-400" />
            <h2 className="text-lg font-bold text-white">Artistas populares en Deezer</h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {liveArtists.slice(0, 10).map((artist, idx) => {
              const art = safeImageUrl(artist.artworkUrl)
              return (
                <button
                  key={`${artist.uri}-${idx}`}
                  type="button"
                  onClick={() => onOpenArtist(artist)}
                  className="group flex flex-col items-center rounded-xl border border-white/5 bg-white/[0.03] p-4 text-center transition hover:bg-white/[0.08]"
                >
                  <div className="relative h-24 w-24 overflow-hidden rounded-full bg-zinc-900 shadow-lg">
                    {art ? (
                      <img
                        src={art}
                        alt={artist.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-500">
                        <Disc3 className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <p className="mt-3 w-full truncate text-xs font-semibold text-white">{artist.title}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">Artista</p>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      {topTracks.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center gap-2">
            <Radio className="h-4 w-4 text-rose-400" />
            <h2 className="text-lg font-bold text-white">Lo más sonado en el servidor</h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {topTracks.slice(0, 10).map((track, idx) => {
              const art = safeImageUrl(track.artworkUrl)
              return (
                <button
                  key={`${track.uri || track.title}-top-${idx}`}
                  type="button"
                  onClick={() => onPlayUri(track.uri, track.title, track)}
                  className="group rounded-xl border border-white/5 bg-white/[0.03] p-3 text-left transition hover:bg-white/[0.08]"
                >
                  <div className="relative overflow-hidden rounded-lg bg-zinc-900">
                    {art ? (
                      <img
                        src={art}
                        alt={track.title}
                        className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex aspect-square w-full items-center justify-center text-zinc-500">
                        <Disc3 className="h-8 w-8" />
                      </div>
                    )}
                    <span className="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                      #{idx + 1}
                    </span>
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition group-hover:translate-y-0 group-hover:opacity-100">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                  </div>
                  <p className="mt-2.5 truncate text-xs font-semibold text-white">{track.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-zinc-400">
                    {track.sourceName ? (
                      <PlatformIcon source={track.sourceName} className="h-3 w-3 shrink-0" />
                    ) : null}
                    <span className="truncate">{track.author}</span>
                  </p>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}
    </div>
  )
}

function TrackCollectionView({
  title,
  subtitle,
  tracks,
  emptyText,
  primaryAction,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPickPlaylist,
}: {
  title: string
  subtitle: string
  tracks: Track[]
  emptyText: string
  primaryAction?: { label: string; onClick: () => void }
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPickPlaylist: (t: Track) => void
}) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="mt-1 text-xs text-zinc-400">{subtitle}</p>
        </div>
        {primaryAction ? (
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-400"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {primaryAction.label}
          </button>
        ) : null}
      </div>
      <TrackRows
        tracks={tracks}
        emptyText={emptyText}
        isLiked={isLiked}
        onToggleLike={onToggleLike}
        onPlayUri={onPlayUri}
        onPickPlaylist={onPickPlaylist}
      />
    </div>
  )
}

function TrackRows({
  tracks,
  emptyText,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPickPlaylist,
}: {
  tracks: Track[]
  emptyText: string
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPickPlaylist: (t: Track) => void
}) {
  if (tracks.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] py-12 text-center text-xs text-zinc-500">
        {emptyText}
      </div>
    )
  }

  return (
    <div className="mt-3 space-y-1">
      {tracks.map((track, idx) => {
        const art = safeImageUrl(track.artworkUrl)
        const liked = isLiked(track)
        return (
          <motion.div
            key={`${track.uri || track.title}-${idx}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: Math.min(idx * 0.02, 0.24), ease: 'easeOut' }}
            className="group flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition hover:bg-white/[0.05]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => onPlayUri(track.uri, track.title, track)}
                aria-label={`Reproducir ${track.title}`}
                className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-zinc-800"
              >
                {art ? (
                  <img src={art} alt={track.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-500">
                    <Disc3 className="h-4 w-4" />
                  </div>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition group-hover:opacity-100">
                  <Play className="h-4 w-4 fill-current text-white" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">{track.title}</p>
                <p className="flex items-center gap-1.5 truncate text-xs text-zinc-400">
                  {track.sourceName ? <PlatformIcon source={track.sourceName} className="h-3.5 w-3.5 shrink-0" /> : null}
                  <span className="truncate">
                    {track.author}
                    {track.sourceName ? ` · ${formatSourceName(track.sourceName)}` : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-xs tabular-nums text-zinc-400 sm:inline">
                {formatDuration(track.length, track.isStream)}
              </span>
              <button
                type="button"
                onClick={() => onPickPlaylist(track)}
                title="Guardar en playlist"
                aria-label={`Guardar ${track.title} en playlist`}
                className="rounded-full p-1.5 text-zinc-500 transition hover:text-white"
              >
                <ListPlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onToggleLike(track)}
                aria-label={liked ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                className={`rounded-full p-1.5 transition ${
                  liked ? 'text-rose-500' : 'text-zinc-500 hover:text-white'
                }`}
              >
                <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onPlayUri(track.uri, track.title, track)}
                title="Añadir a la cola"
                aria-label={`Añadir ${track.title} a la cola`}
                className="rounded-full bg-white/5 p-1.5 text-zinc-300 transition hover:bg-rose-500 hover:text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

function AlbumGrid({
  albums,
  onPreviewAlbum,
}: {
  albums: SearchAlbum[]
  onPreviewAlbum: (album: SearchAlbum) => void
}) {
  if (albums.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] py-12 text-center text-xs text-zinc-500">
        No encontramos álbumes para esta búsqueda.
      </div>
    )
  }
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {albums.map((album, idx) => {
        const art = safeImageUrl(album.artworkUrl)
        return (
          <button
            key={`${album.uri}-${idx}`}
            type="button"
            onClick={() => onPreviewAlbum(album)}
            className="group rounded-xl border border-white/5 bg-white/[0.03] p-3 text-left transition hover:bg-white/[0.08]"
          >
            <div className="relative overflow-hidden rounded-lg">
              {art ? (
                <img src={art} alt={album.title} className="aspect-square w-full object-cover transition duration-300 group-hover:scale-105" />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center bg-zinc-800 text-zinc-500">
                  <Disc3 className="h-8 w-8" />
                </div>
              )}
              <span className="absolute bottom-2 right-2 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition group-hover:translate-y-0 group-hover:opacity-100">
                <Play className="h-4 w-4 fill-current" />
              </span>
            </div>
            <p className="mt-2.5 truncate text-sm font-semibold text-white">{album.title}</p>
            <p className="truncate text-xs text-zinc-400">{album.author || 'Álbum'}</p>
          </button>
        )
      })}
    </div>
  )
}

function ArtistGrid({
  artists,
  onOpenArtist,
  onPlayUri,
}: {
  artists: SearchArtist[]
  onOpenArtist: (artist: SearchArtist) => void
  onPlayUri: (uri: string | null | undefined, label?: string) => void
}) {
  if (artists.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] py-12 text-center text-xs text-zinc-500">
        No encontramos artistas para esta búsqueda.
      </div>
    )
  }
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {artists.map((artist, idx) => {
        const art = safeImageUrl(artist.artworkUrl)
        const name = artist.name || artist.title || 'Artista'
        return (
          <div
            key={`${artist.uri || name}-${idx}`}
            role="button"
            tabIndex={0}
            onClick={() => onOpenArtist(artist)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpenArtist(artist)
              }
            }}
            className="group cursor-pointer rounded-xl border border-white/5 bg-white/[0.03] p-4 text-center transition hover:bg-white/[0.08]"
          >
            <div className="relative mx-auto w-28">
              {art ? (
                <img src={art} alt={name} className="aspect-square w-28 rounded-full object-cover transition duration-300 group-hover:scale-105" />
              ) : (
                <div className="flex aspect-square w-28 items-center justify-center rounded-full bg-zinc-800 text-zinc-500">
                  <Disc3 className="h-8 w-8" />
                </div>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onPlayUri(artist.uri, name)
                }}
                aria-label={`Reproducir ${name}`}
                title={`Reproducir ${name}`}
                className="absolute bottom-0 right-0 flex h-8 w-8 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition hover:bg-rose-400 group-hover:translate-y-0 group-hover:opacity-100"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
            <p className="mt-3 truncate text-sm font-semibold text-white">{name}</p>
            <p className="text-xs text-zinc-400">Artista</p>
          </div>
        )
      })}
    </div>
  )
}

function ArtistDetailView({
  profile,
  loading,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPreviewAlbum,
  onPickPlaylist,
}: {
  profile: { artist: SearchArtist; tracks: Track[]; albums: SearchAlbum[] }
  loading: boolean
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPreviewAlbum: (album: SearchAlbum) => void
  onPickPlaylist: (t: Track) => void
}) {
  const { artist, tracks, albums } = profile
  const name = artist.name || artist.title || 'Artista'
  const art = safeImageUrl(artist.artworkUrl)
  const artistRgb = useArtworkColor(art)

  return (
    <div className="space-y-8">
      <div
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(${artistRgb}, 0.42) 0%, rgba(16, 16, 22, 0.96) 100%)`,
        }}
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#14141b] p-6 sm:p-8 transition-[background-image] duration-700"
      >
        {art ? (
          <img
            src={art}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-2xl"
          />
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0d12]/90 via-transparent to-transparent" />

        <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:items-end">
          {art ? (
            <img
              src={art}
              alt={name}
              className="h-28 w-28 shrink-0 rounded-full object-cover shadow-2xl ring-2 ring-white/15 sm:h-36 sm:w-36"
            />
          ) : (
            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-500 ring-2 ring-white/10 sm:h-36 sm:w-36">
              <Disc3 className="h-12 w-12" />
            </div>
          )}

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-300">
              {artist.sourceName ? <PlatformIcon source={artist.sourceName} className="h-3.5 w-3.5" /> : null}
              <span>Artista</span>
            </div>
            <h1 className="mt-2 truncate text-3xl font-black tracking-tight text-white sm:text-5xl">
              {name}
            </h1>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <button
                type="button"
                onClick={() => onPlayUri(artist.uri, name)}
                className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Reproducir Top Tracks
              </button>
              {tracks.length > 0 ? (
                <span className="text-xs text-zinc-400">
                  {tracks.length} {tracks.length === 1 ? 'pista popular' : 'pistas populares'}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando canciones populares y álbumes de {name}…
        </div>
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-lg font-bold text-white">Canciones populares</h2>
            <TrackRows
              tracks={tracks}
              emptyText="No encontramos canciones populares disponibles para este artista."
              isLiked={isLiked}
              onToggleLike={onToggleLike}
              onPlayUri={onPlayUri}
              onPickPlaylist={onPickPlaylist}
            />
          </section>

          {albums.length > 0 ? (
            <section>
              <h2 className="mb-2 text-lg font-bold text-white">Álbumes</h2>
              <AlbumGrid albums={albums} onPreviewAlbum={onPreviewAlbum} />
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}

function AlbumDetailView({
  detail,
  loading,
  isLiked,
  onToggleLike,
  onPlayUri,
  onPickPlaylist,
}: {
  detail: { album: SearchAlbum; tracks: Track[] }
  loading: boolean
  isLiked: (t?: Track | null) => boolean
  onToggleLike: (t: Track) => void
  onPlayUri: (uri: string | null | undefined, label?: string, trackObj?: Track) => void
  onPickPlaylist: (t: Track) => void
}) {
  const { album, tracks } = detail
  const art = safeImageUrl(album.artworkUrl) || safeImageUrl(tracks[0]?.artworkUrl)

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#14141b] p-6 sm:p-8">
        {art ? (
          <img
            src={art}
            alt=""
            aria-hidden
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
          />
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/65 to-transparent" />

        <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:items-end">
          {art ? (
            <img
              src={art}
              alt={album.title}
              className="h-32 w-32 shrink-0 rounded-xl object-cover shadow-2xl ring-1 ring-white/15 sm:h-40 sm:w-40"
            />
          ) : (
            <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-500 ring-1 ring-white/10 sm:h-40 sm:w-40">
              <Disc3 className="h-12 w-12" />
            </div>
          )}

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-300">
              {album.sourceName ? <PlatformIcon source={album.sourceName} className="h-3.5 w-3.5" /> : null}
              <span>Álbum</span>
            </div>
            <h1 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {album.title}
            </h1>
            <p className="mt-1 truncate text-sm text-zinc-300">
              {album.author || 'Artista'}
              {album.releaseDate ? ` · ${album.releaseDate.slice(0, 4)}` : ''}
              {tracks.length > 0 ? ` · ${tracks.length} canciones` : ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <button
                type="button"
                onClick={() => onPlayUri(album.uri, album.title)}
                className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Reproducir álbum
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando canciones del álbum…
        </div>
      ) : (
        <TrackRows
          tracks={tracks}
          emptyText="No encontramos pistas disponibles en este álbum."
          isLiked={isLiked}
          onToggleLike={onToggleLike}
          onPlayUri={onPlayUri}
          onPickPlaylist={onPickPlaylist}
        />
      )}
    </div>
  )
}
