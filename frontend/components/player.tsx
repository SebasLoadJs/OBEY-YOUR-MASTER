'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Disc3,
  FileText,
  Library,
  ListMusic,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { duration, imageURL, type Guild, type Track } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'
import type { MusicSession } from './music'
import { MusicExtras } from './music-extras'
import { Button, DiscordChannelSelect, EmptyState, ErrorBanner, IconButton, Skeleton, SliderControl, StatusBadge } from './ui'

type Kind = 'tracks' | 'albums' | 'artists'
type Source = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube'
type PlayerTab = 'queue' | 'lyrics' | 'search'
type Item = { title: string; author: string; uri: string; artworkUrl: string | null; length: number; sourceName: string }
type Catalog = { tracks: Item[]; albums: Item[]; artists: Item[]; statuses?: Record<string, string>; issues?: Record<string, { reason?: string }> }
type VoiceChannel = { id: string; name: string }

const SOURCE_LABELS: Array<{ id: Source; label: string; icon?: string }> = [
  { id: 'auto', label: 'Todo' },
  { id: 'spotify', label: 'Spotify', icon: '/obey-icons/brand_spotify.svg' },
  { id: 'applemusic', label: 'Apple Music', icon: '/obey-icons/brand_applemusic.svg' },
  { id: 'ytmusic', label: 'YT Music', icon: '/obey-icons/brand_youtubemusic.svg' },
  { id: 'youtube', label: 'YouTube' },
]

const rows = (value: unknown, limit = 50): Item[] =>
  Array.isArray(value)
    ? value.slice(0, limit).flatMap((row: unknown) => {
        if (!row || typeof row !== 'object') return []
        const item = row as Record<string, unknown>
        if (typeof item.title !== 'string' || typeof item.uri !== 'string' || !item.uri || item.uri.length > 2000) return []
        return [
          {
            title: item.title.slice(0, 256),
            author: typeof item.author === 'string' ? item.author.slice(0, 256) : 'Artista desconocido',
            uri: item.uri,
            artworkUrl: imageURL(item.artworkUrl),
            length: typeof item.length === 'number' && item.length > 0 ? item.length : 0,
            sourceName: typeof item.sourceName === 'string' ? item.sourceName : '',
          },
        ]
      })
    : []

const queueRows = (value: unknown): Track[] =>
  Array.isArray(value)
    ? value.slice(0, 100).flatMap((row: unknown) => {
        if (!row || typeof row !== 'object') return []
        const item = row as Record<string, unknown>
        if (typeof item.title !== 'string' || typeof item.author !== 'string') return []
        return [
          {
            title: item.title.slice(0, 256),
            author: item.author.slice(0, 256),
            artworkUrl: imageURL(item.artworkUrl),
            length: typeof item.length === 'number' && Number.isFinite(item.length) && item.length > 0 ? item.length : 0,
            elapsed: 0,
            uri: typeof item.uri === 'string' ? item.uri : null,
            identifier: typeof item.identifier === 'string' ? item.identifier : null,
            sourceName: typeof item.sourceName === 'string' ? item.sourceName : '',
            isStream: item.isStream === true,
          },
        ]
      })
    : []

export function MusicWorkspace({
  guild,
  csrfToken,
  openLibrary,
  verify,
  session,
  initialTab = 'queue',
}: {
  guild: Guild
  csrfToken: string
  openLibrary: () => void
  verify: () => void
  session?: MusicSession
  initialTab?: PlayerTab
}) {
  if (session) {
    return (
      <MusicWorkspaceView
        guild={guild}
        csrfToken={csrfToken}
        music={session}
        openLibrary={openLibrary}
        verify={verify}
        initialTab={initialTab}
      />
    )
  }
  return (
    <StandaloneMusicWorkspace
      guild={guild}
      csrfToken={csrfToken}
      openLibrary={openLibrary}
      verify={verify}
      initialTab={initialTab}
    />
  )
}

function StandaloneMusicWorkspace(props: {
  guild: Guild
  csrfToken: string
  openLibrary: () => void
  verify: () => void
  initialTab: PlayerTab
}) {
  const music = useMusic(props.guild.id, props.csrfToken)
  return (
    <MusicWorkspaceView
      guild={props.guild}
      csrfToken={props.csrfToken}
      music={music}
      openLibrary={props.openLibrary}
      verify={props.verify}
      initialTab={props.initialTab}
    />
  )
}

function MusicWorkspaceView({
  guild,
  csrfToken,
  music,
  openLibrary,
  verify,
  initialTab,
}: {
  guild: Guild
  csrfToken: string
  music: MusicSession
  openLibrary: () => void
  verify: () => void
  initialTab: PlayerTab
}) {
  const { locale, t } = useI18n()
  const { state, connection, error: playerError, pending: controlPending, action, reconnect } = music
  const elapsed = useElapsed(state)
  const [tab, setTab] = useState<PlayerTab>(initialTab)
  const [railMode, setRailMode] = useState<'lyrics' | 'session'>('lyrics')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Kind>('tracks')
  const [source, setSource] = useState<Source>('auto')
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [detail, setDetail] = useState<{ title: string; tracks: Item[] } | null>(null)
  const [searching, setSearching] = useState(false)
  const [working, setWorking] = useState(false)
  const [notice, setNotice] = useState('')
  const [voiceChannels, setVoiceChannels] = useState<VoiceChannel[]>([])
  const [voiceChannelId, setVoiceChannelId] = useState('')
  const [moreQueue, setMoreQueue] = useState<Track[]>([])
  const [queueLoading, setQueueLoading] = useState(false)
  const requestId = useRef(0)
  const busy = useRef(false)
  const queueIdentity = `${state?.sessionId || ''}:${state?.revision ?? -1}`
  const latestQueueIdentity = useRef(queueIdentity)
  latestQueueIdentity.current = queueIdentity

  const errorText = (reason: unknown) =>
    reason instanceof ApiError && ([401, 403].includes(reason.status) || reason.code === 'no_permission')
      ? locale === 'en'
        ? 'Could not verify your permissions. Re-open the panel.'
        : 'No pude verificar tus permisos. Vuelve a abrir el panel.'
      : locale === 'en'
        ? 'Operation could not be confirmed. Check state before retrying.'
        : 'No pude confirmar la operación. Revisa el estado antes de repetirla.'

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    setMoreQueue([])
  }, [state?.sessionId, state?.revision])

  useEffect(() => {
    const controller = new AbortController()
    request<{ channels?: VoiceChannel[] }>(`/api/player/${guild.id}/voice-channels`, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data.channels)) {
          setVoiceChannels(data.channels.filter(row => /^\d{17,20}$/.test(row.id) && typeof row.name === 'string'))
        }
      })
      .catch(() => {})
    return () => {
      controller.abort()
      requestId.current++
    }
  }, [guild.id])

  const search = async (event: FormEvent) => {
    event.preventDefault()
    const text = query.trim()
    if (!text || text.length > 2000 || busy.current || connection === 'denied') return
    const id = ++requestId.current
    busy.current = true
    setSearching(true)
    setNotice('')
    setDetail(null)
    setCatalog(null)
    setTab('search')
    try {
      const data = await request<Catalog>(`/api/player/${guild.id}/search`, {
        csrfToken,
        signal: AbortSignal.timeout(15000),
        body: { query: text, kind, source },
      })
      if (id !== requestId.current) return
      setCatalog({
        tracks: rows(data.tracks),
        albums: rows(data.albums),
        artists: rows(data.artists),
        statuses: data.statuses,
        issues: data.issues,
      })
      if (data.statuses?.[kind] === 'unavailable') {
        setNotice(locale === 'en' ? 'Provider did not respond. Try another source.' : 'Este proveedor no respondió. Prueba otra fuente.')
      }
    } catch (reason) {
      if (id === requestId.current) setNotice(errorText(reason))
    } finally {
      busy.current = false
      if (id === requestId.current) setSearching(false)
    }
  }

  const preview = async (item: Item) => {
    if (working) return
    setWorking(true)
    setDetail(null)
    setNotice('')
    try {
      if (kind === 'albums') {
        const result = await request<{ title?: string; tracks?: Item[] }>(`/api/player/${guild.id}/preview`, {
          csrfToken,
          signal: AbortSignal.timeout(20000),
          body: { uri: item.uri },
        })
        setDetail({ title: result.title || item.title, tracks: rows(result.tracks, 500) })
      } else {
        const result = await request<{ artist?: Item; tracks?: Item[]; availability?: string }>(`/api/player/${guild.id}/search`, {
          csrfToken,
          signal: AbortSignal.timeout(20000),
          body: { query: item.uri, kind: 'artist', source: item.sourceName },
        })
        setDetail({ title: result.artist?.title || item.title, tracks: rows(result.tracks) })
        if (result.availability === 'top_tracks_unavailable') {
          setNotice(locale === 'en' ? 'Popular tracks unavailable from this provider.' : 'Este proveedor no ofrece canciones populares para el artista.')
        }
      }
    } catch (reason) {
      setNotice(errorText(reason))
    } finally {
      setWorking(false)
    }
  }

  const add = async (item: Item) => {
    if (working || controlPending || connection === 'denied') return
    const channel = state?.voiceChannelId || voiceChannelId
    if (!channel) {
      const msg = locale === 'en' ? 'Select a voice channel to start playback.' : 'Elige un canal de voz para iniciar reproducción.'
      setNotice(msg)
      toast.info(msg)
      setTab('search')
      return
    }
    setWorking(true)
    setNotice(locale === 'en' ? 'Queueing…' : 'Añadiendo a la cola…')
    try {
      const result = await request<{ added?: number }>(`/api/player/${guild.id}/add`, {
        csrfToken,
        signal: AbortSignal.timeout(45000),
        body: { uri: item.uri, voiceChannelId: channel },
      })
      if (!Number.isSafeInteger(result.added) || !result.added || result.added < 1) throw new Error('add_unconfirmed')
      const msg =
        result.added === 1
          ? locale === 'en'
            ? 'Track added to queue.'
            : 'Canción añadida a la cola.'
          : locale === 'en'
            ? `${result.added} tracks queued.`
            : `${result.added} canciones añadidas.`
      setNotice(msg)
      toast.success(msg)
      reconnect()
    } catch (reason) {
      const err = errorText(reason)
      setNotice(err)
      toast.error(err)
    } finally {
      setWorking(false)
    }
  }

  const loadMore = async () => {
    if (!state?.active || queueLoading || connection === 'denied') return
    const offset = state.queue.length + moreQueue.length
    const identity = queueIdentity
    setQueueLoading(true)
    try {
      const data = await request<{ revision: number; offset: number; total: number; tracks: unknown }>(
        `/api/player/${guild.id}/queue?offset=${offset}&limit=50`,
        { signal: AbortSignal.timeout(10000) }
      )
      if (
        latestQueueIdentity.current !== identity ||
        data.revision !== state.revision ||
        data.offset !== offset ||
        data.total !== state.queueTotal
      ) {
        throw Error('queue_changed')
      }
      const next = queueRows(data.tracks)
      if (!next.length) throw Error('queue_unavailable')
      setMoreQueue(current => (latestQueueIdentity.current === identity ? [...current, ...next] : current))
    } catch (reason) {
      setNotice(errorText(reason))
    } finally {
      setQueueLoading(false)
    }
  }

  const kinds: { id: Kind; label: string }[] = [
    { id: 'tracks', label: locale === 'en' ? 'Tracks' : 'Canciones' },
    { id: 'albums', label: locale === 'en' ? 'Albums' : 'Álbumes' },
    { id: 'artists', label: locale === 'en' ? 'Artists' : 'Artistas' },
  ]

  const results = kind === 'tracks' ? catalog?.tracks : kind === 'albums' ? catalog?.albums : catalog?.artists
  const visibleQueue = [...(state?.queue || []), ...moreQueue]
  const available = !!state?.active && ['ready', 'live'].includes(connection) && !controlPending && !working
  const totalLength = state?.current?.length || 1
  const currentVoiceName = voiceChannels.find(c => c.id === state?.voiceChannelId)?.name

  return (
    <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
      {(playerError || notice) && (
        <ErrorBanner
          tone={playerError ? 'danger' : 'success'}
          message={playerError || notice}
          onRetry={connection === 'denied' ? verify : playerError ? reconnect : undefined}
          retryLabel={t('state.retry')}
        />
      )}

      <div className="ph-music-3col">
        {/* Main Center Zone: Editorial Hero + Scrubber/Transport + Track Table */}
        <div className="ph-music-main">
          <section className="ph-hero-stage" aria-labelledby="music-hero-title">
            {state?.active && state.current?.artworkUrl ? (
              <img
                src={state.current.artworkUrl}
                alt={state.current.title}
                width={112}
                height={112}
                referrerPolicy="no-referrer"
                className="ph-hero-cover"
              />
            ) : (
              <img src="/wild-joker.png" alt="Wild Joker Studio" width={112} height={112} className="ph-hero-cover" />
            )}

            <div className="ph-hero-meta">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <StatusBadge tone={state?.active && !state.paused ? 'live' : 'gold'} dot>
                    {state?.active
                      ? state.paused
                        ? locale === 'en'
                          ? 'Paused'
                          : 'En pausa'
                        : locale === 'en'
                          ? 'Playing on Discord'
                          : 'Sonando en Discord'
                      : t('music.idleTitle')}
                  </StatusBadge>
                  {currentVoiceName ? <span style={{ fontSize: 12, color: 'var(--muted)' }}># {currentVoiceName}</span> : null}
                </div>

                <Button size="sm" variant="secondary" onClick={openLibrary}>
                  <Library size={14} aria-hidden="true" /> {t('view.library')}
                </Button>
              </div>

              <div>
                <h1 id="music-hero-title" className="ph-hero-title">
                  {state?.active && state.current ? state.current.title : `${guild.name} · ${t('view.music')}`}
                </h1>
                <p className="ph-hero-sub">
                  {state?.active && state.current
                    ? `${state.current.author}${state.current.sourceName ? ` · ${state.current.sourceName}` : ''}`
                    : t('music.idleDesc')}
                </p>
              </div>

              {state?.active && state.current ? (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div>
                    <SliderControl
                      label={locale === 'en' ? 'Playback scrubber' : 'Progreso de reproducción'}
                      value={Math.min(elapsed, totalLength)}
                      max={totalLength}
                      step={5000}
                      disabled={!available || !state.current.length || state.current.isStream}
                      valueText={`${duration(elapsed)} / ${duration(state.current.length)}`}
                      onSeek={nextMs => action('seek', nextMs)}
                    />
                    <div className="ph-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                      <span>{duration(elapsed)}</span>
                      <span>{duration(state.current.length)}</span>
                    </div>
                  </div>

                  <div className="ph-hero-controls">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className={`studio-chip-btn ${state.shuffle ? 'active' : ''}`}
                        disabled={!available}
                        aria-label={locale === 'en' ? 'Shuffle queue' : 'Mezclar cola'}
                        onClick={() => action('shuffle')}
                      >
                        <Shuffle size={14} aria-hidden="true" />
                      </button>
                      <IconButton size="sm" variant="secondary" disabled={!available || !state.historyLength} label={t('music.prev')} onClick={() => action('previous')}>
                        <SkipBack size={16} aria-hidden="true" />
                      </IconButton>
                      <IconButton size="md" variant="primary" disabled={!available} label={state.paused ? t('music.resume') : t('music.pause')} onClick={() => action('pause')}>
                        {state.paused ? <Play size={17} fill="currentColor" aria-hidden="true" /> : <Pause size={17} fill="currentColor" aria-hidden="true" />}
                      </IconButton>
                      <IconButton size="sm" variant="secondary" disabled={!available} label={t('music.skip')} onClick={() => action('skip')}>
                        <SkipForward size={16} aria-hidden="true" />
                      </IconButton>
                      <button
                        type="button"
                        className={`studio-chip-btn ${state.loop !== 'none' ? 'active' : ''}`}
                        disabled={!available}
                        onClick={() => action('loop', state.loop === 'none' ? 'track' : state.loop === 'track' ? 'queue' : 'none')}
                      >
                        {state.loop === 'track' ? <Repeat1 size={14} aria-hidden="true" /> : <Repeat size={14} aria-hidden="true" />}
                        {state.loop === 'none' ? (locale === 'en' ? 'Loop' : 'Repetir') : state.loop === 'track' ? (locale === 'en' ? 'Track' : 'Pista') : locale === 'en' ? 'Queue' : 'Cola'}
                      </button>
                      <button
                        type="button"
                        className={`studio-chip-btn ${state.autoplay ? 'active' : ''}`}
                        disabled={!available}
                        onClick={() => action('autoplay')}
                      >
                        <Sparkles size={13} aria-hidden="true" /> Autoplay
                      </button>
                      <IconButton size="sm" variant="ghost" disabled={!available} label={t('music.stop')} onClick={() => action('stop')}>
                        <Square size={14} aria-hidden="true" />
                      </IconButton>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <IconButton size="sm" variant="ghost" label={locale === 'en' ? 'Volume down' : 'Bajar volumen'} disabled={!available} onClick={() => action('volume', Math.max(0, state.volume - 10))}>
                        {state.volume === 0 ? <VolumeX size={15} aria-hidden="true" /> : <Volume1 size={15} aria-hidden="true" />}
                      </IconButton>
                      <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', minWidth: 38, textAlign: 'center' }}>
                        {state.volume}%
                      </span>
                      <IconButton size="sm" variant="ghost" label={locale === 'en' ? 'Volume up' : 'Subir volumen'} disabled={!available} onClick={() => action('volume', Math.min(200, state.volume + 10))}>
                        <Volume2 size={15} aria-hidden="true" />
                      </IconButton>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 4 }}>
                  <Button variant="primary" size="sm" onClick={() => setTab('search')}>
                    <Search size={14} aria-hidden="true" /> {t('music.search')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={openLibrary}>
                    <Library size={14} aria-hidden="true" /> {t('view.library')}
                  </Button>
                </div>
              )}
            </div>
          </section>

          <section className="sp-stage" aria-label={locale === 'en' ? 'Queue & discovery workspace' : 'Espacio de cola y búsqueda'}>
            <nav className="sp-tabs" aria-label={locale === 'en' ? 'Player tabs' : 'Vistas del reproductor'}>
              <button type="button" className={`sp-tab ${tab === 'queue' ? 'active' : ''}`} onClick={() => setTab('queue')}>
                <ListMusic size={15} aria-hidden="true" />
                {t('music.queue')} ({state?.queueTotal ?? visibleQueue.length})
              </button>
              <button type="button" className={`sp-tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>
                <Search size={15} aria-hidden="true" />
                {t('music.search')}
              </button>
              <button type="button" className={`sp-tab ${tab === 'lyrics' ? 'active' : ''}`} onClick={() => setTab('lyrics')}>
                <FileText size={15} aria-hidden="true" />
                {t('music.lyrics')}
              </button>
            </nav>

            <div style={{ padding: 'clamp(12px, 3vw, 18px)', display: 'grid', gap: 16, minWidth: 0 }}>
              {tab === 'queue' && (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                      {visibleQueue.length
                        ? locale === 'en'
                          ? `Showing ${visibleQueue.length} of ${state?.queueTotal ?? visibleQueue.length} upcoming tracks`
                          : `Mostrando ${visibleQueue.length} de ${state?.queueTotal ?? visibleQueue.length} pistas siguientes`
                        : locale === 'en'
                          ? 'Upcoming queue is empty'
                          : 'La cola siguiente está vacía'}
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {state?.active && visibleQueue.length > 0 && (
                        <Button size="sm" variant="danger" disabled={!available} onClick={() => action('clearqueue')}>
                          <Trash2 size={13} aria-hidden="true" /> {locale === 'en' ? 'Clear queue' : 'Vaciar cola'}
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setTab('search')}>
                        <Plus size={13} aria-hidden="true" /> {locale === 'en' ? 'Add track' : 'Añadir pista'}
                      </Button>
                    </div>
                  </div>

                  {visibleQueue.length ? (
                    <div className="ph-track-table">
                      {visibleQueue.map((item, index) => (
                        <div key={`${index}:${item.title}`} className="ph-track-row">
                          <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
                            {index + 1}
                          </span>
                          <img
                            src={item.artworkUrl || '/img/music-placeholder.svg'}
                            alt=""
                            width={38}
                            height={38}
                            loading="lazy"
                            style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.title}
                            </strong>
                            <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.author}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{duration(item.length)}</span>
                            <Button size="sm" variant="secondary" disabled={!available} onClick={() => action('jump', index + 1)}>
                              <Play size={12} aria-hidden="true" /> {locale === 'en' ? 'Play' : 'Tocar'}
                            </Button>
                            <IconButton size="sm" variant="ghost" label={`${locale === 'en' ? 'Remove' : 'Quitar'} ${item.title}`} disabled={!available} onClick={() => action('remove', index + 1)}>
                              <Trash2 size={13} aria-hidden="true" />
                            </IconButton>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      jokerBadge="/brand/badges/obey_badge_music.png"
                      title={locale === 'en' ? 'Queue is empty' : 'Sin pistas en espera'}
                      description={locale === 'en' ? 'Search Spotify, Apple Music or YouTube Music to add tracks.' : 'Explora Spotify, Apple Music o YT Music para añadir música a la cola.'}
                      action={
                        <Button size="sm" variant="primary" onClick={() => setTab('search')}>
                          <Search size={13} aria-hidden="true" /> {t('music.search')}
                        </Button>
                      }
                    />
                  )}

                  {state && state.queueTotal > visibleQueue.length && (
                    <Button size="sm" variant="secondary" disabled={queueLoading || connection === 'denied'} onClick={loadMore}>
                      {queueLoading
                        ? t('state.loading')
                        : locale === 'en'
                          ? `Load more (${visibleQueue.length} of ${state.queueTotal})`
                          : `Cargar más pistas (${visibleQueue.length} de ${state.queueTotal})`}
                    </Button>
                  )}
                </div>
              )}

              {tab === 'lyrics' && (
                <MusicExtras
                  guildId={guild.id}
                  csrfToken={csrfToken}
                  current={state?.current || null}
                  playbackId={state?.playbackId || null}
                  elapsed={elapsed}
                  available={available}
                  mode="stage"
                />
              )}

              {tab === 'search' && (
                <div style={{ display: 'grid', gap: 14 }}>
                  <form onSubmit={search} style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ position: 'relative', flex: '1 1 260px' }}>
                        <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                        <input
                          id="music-query"
                          type="search"
                          className="obey-field-input"
                          style={{ paddingLeft: 36 }}
                          maxLength={2000}
                          value={query}
                          onChange={event => setQuery(event.target.value)}
                          placeholder={locale === 'en' ? 'Search track, album, artist or URL…' : 'Buscar canción, álbum, artista o URL…'}
                          disabled={searching}
                          required
                        />
                      </div>
                      <Button variant="primary" disabled={searching || working || connection === 'denied'} type="submit">
                        {searching ? (locale === 'en' ? 'Searching…' : 'Buscando…') : locale === 'en' ? 'Search' : 'Buscar'}
                      </Button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {kinds.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            className={`studio-chip-btn ${kind === item.id ? 'active' : ''}`}
                            disabled={searching || working}
                            onClick={() => {
                              setKind(item.id)
                              setCatalog(null)
                              setDetail(null)
                              setNotice('')
                            }}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {SOURCE_LABELS.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            className={`studio-chip-btn ${source === item.id ? 'active' : ''}`}
                            disabled={searching}
                            onClick={() => setSource(item.id)}
                          >
                            {item.icon ? <img src={item.icon} alt="" width={14} height={14} aria-hidden="true" /> : null}
                            {item.label === 'Todo' && locale === 'en' ? 'All' : item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </form>

                  {!state?.voiceChannelId && (
                    <DiscordChannelSelect
                      id="music-voice"
                      label={locale === 'en' ? 'Target voice channel' : 'Canal de voz para reproducir'}
                      value={voiceChannelId}
                      channels={voiceChannels}
                      noneLabel={locale === 'en' ? 'Select voice channel…' : 'Selecciona un canal de voz…'}
                      onChange={setVoiceChannelId}
                    />
                  )}

                  {searching && (
                    <div style={{ display: 'grid', gap: 8 }} role="status">
                      <Skeleton height={52} radius={8} />
                      <Skeleton height={52} radius={8} />
                      <Skeleton height={52} radius={8} />
                    </div>
                  )}

                  {catalog && (
                    <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                      {results?.length
                        ? `${results.length} ${locale === 'en' ? 'results' : 'resultados'}`
                        : catalog.statuses?.[kind] === 'unsupported'
                          ? locale === 'en'
                            ? 'This source does not support this search mode.'
                            : 'Esta fuente no admite este tipo de búsqueda.'
                          : locale === 'en'
                            ? 'No results matched your search.'
                            : 'No encontramos coincidencias para tu búsqueda.'}
                    </p>
                  )}

                  {results?.length ? (
                    <div className="ph-track-table">
                      {results.map((item, index) => (
                        <div key={`${item.uri}:${index}`} className="ph-track-row">
                          <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>{index + 1}</span>
                          <img
                            src={item.artworkUrl || '/img/music-placeholder.svg'}
                            alt=""
                            width={40}
                            height={40}
                            loading="lazy"
                            style={{ width: 40, height: 40, borderRadius: 7, objectFit: 'cover' }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.title}
                            </strong>
                            <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.author}
                              {item.length ? ` · ${duration(item.length)}` : ''}
                              {item.sourceName ? ` · ${item.sourceName}` : ''}
                            </span>
                          </div>
                          {kind === 'tracks' ? (
                            <Button size="sm" variant="secondary" disabled={working || connection === 'denied'} onClick={() => add(item)}>
                              <Plus size={13} aria-hidden="true" /> {locale === 'en' ? 'Add' : 'Añadir'}
                            </Button>
                          ) : (
                            <Button size="sm" variant="secondary" disabled={working || connection === 'denied'} onClick={() => preview(item)}>
                              {locale === 'en' ? 'Inspect' : 'Explorar'}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {detail && (
                    <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'grid', gap: 10 }} aria-labelledby="music-detail-title">
                      <h4 id="music-detail-title" style={{ margin: 0, fontSize: 15 }}>
                        {detail.title}
                      </h4>
                      {detail.tracks.length ? (
                        <div className="ph-track-table">
                          {detail.tracks.map((item, index) => (
                            <div key={`${item.uri}:${index}`} className="ph-track-row">
                              <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>{index + 1}</span>
                              <img src={item.artworkUrl || '/img/music-placeholder.svg'} alt="" width={36} height={36} style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'cover' }} />
                              <div style={{ minWidth: 0 }}>
                                <strong style={{ display: 'block', fontSize: 13.5 }}>{item.title}</strong>
                                <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>{item.author}</span>
                              </div>
                              <Button size="sm" variant="secondary" disabled={working || connection === 'denied'} onClick={() => add(item)}>
                                <Plus size={12} aria-hidden="true" /> {locale === 'en' ? 'Add' : 'Añadir'}
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                          {locale === 'en' ? 'No tracks in this collection.' : 'Sin pistas disponibles para esta colección.'}
                        </p>
                      )}
                    </section>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Zone: Contextual Lyrics & NyxLink Session Rail */}
        <aside className="ph-right-rail" aria-label={locale === 'en' ? 'Contextual playback rail' : 'Panel contextual de reproducción'}>
          <div className="ph-rail-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={railMode === 'lyrics'} className={`ph-rail-tab${railMode === 'lyrics' ? ' active' : ''}`} onClick={() => setRailMode('lyrics')}>
              {locale === 'en' ? 'Lyrics' : 'Letra'}
            </button>
            <button type="button" role="tab" aria-selected={railMode === 'session'} className={`ph-rail-tab${railMode === 'session' ? ' active' : ''}`} onClick={() => setRailMode('session')}>
              {locale === 'en' ? 'Session' : 'Sesión'}
            </button>
          </div>

          {railMode === 'lyrics' ? (
            <MusicExtras
              guildId={guild.id}
              csrfToken={csrfToken}
              current={state?.current || null}
              playbackId={state?.playbackId || null}
              elapsed={elapsed}
              available={available}
              mode="stage"
            />
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <span style={{ color: 'var(--muted)' }}>NyxLink</span>
                <StatusBadge tone={connection === 'live' || connection === 'ready' ? 'live' : 'gold'} dot>
                  {connection}
                </StatusBadge>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--muted)' }}>{locale === 'en' ? 'Voice channel' : 'Canal de voz'}</span>
                <strong>{currentVoiceName ? `#${currentVoiceName}` : '—'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--muted)' }}>Autoplay</span>
                <strong className="ph-mono">{state?.autoplay ? 'ON' : 'OFF'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--muted)' }}>{locale === 'en' ? 'Loop mode' : 'Repetición'}</span>
                <strong className="ph-mono">{state?.loop || 'none'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--muted)' }}>{locale === 'en' ? 'Volume' : 'Volumen'}</span>
                <strong className="ph-mono">{state?.volume ?? 100}%</strong>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
