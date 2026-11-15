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
import { duration, imageURL, type Guild, type Track } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'
import type { MusicSession } from './music'
import { MusicExtras } from './music-extras'

type Kind = 'tracks' | 'albums' | 'artists'
type Source = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube'
type PlayerTab = 'queue' | 'lyrics' | 'search'
type Item = { title: string; author: string; uri: string; artworkUrl: string | null; length: number; sourceName: string }
type Catalog = { tracks: Item[]; albums: Item[]; artists: Item[]; statuses?: Record<string, string>; issues?: Record<string, { reason?: string }> }
type VoiceChannel = { id: string; name: string }

const kinds: { id: Kind; label: string }[] = [
  { id: 'tracks', label: 'Canciones' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'artists', label: 'Artistas' },
]

const SOURCE_LABELS: Array<{ id: Source; label: string }> = [
  { id: 'auto', label: 'Todo' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'applemusic', label: 'Apple Music' },
  { id: 'ytmusic', label: 'YT Music' },
  { id: 'youtube', label: 'YouTube' },
]

const errorText = (reason: unknown) =>
  reason instanceof ApiError && ([401, 403].includes(reason.status) || reason.code === 'no_permission')
    ? 'No pude verificar tus permisos. Vuelve a abrir el panel.'
    : 'No pude confirmar la operación. Revisa el estado antes de repetirla.'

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
  const { state, connection, error: playerError, pending: controlPending, action, reconnect } = music
  const elapsed = useElapsed(state)
  const [tab, setTab] = useState<PlayerTab>(initialTab)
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
      if (data.statuses?.[kind] === 'unavailable') setNotice('Este proveedor no respondió. Prueba otra fuente.')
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
          setNotice('Este proveedor no ofrece canciones populares para el artista.')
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
      setNotice('Elige un canal de voz para iniciar reproducción.')
      toast.info('Selecciona primero un canal de voz.')
      setTab('search')
      return
    }
    setWorking(true)
    setNotice('Añadiendo a la cola…')
    try {
      const result = await request<{ added?: number }>(`/api/player/${guild.id}/add`, {
        csrfToken,
        signal: AbortSignal.timeout(45000),
        body: { uri: item.uri, voiceChannelId: channel },
      })
      if (!Number.isSafeInteger(result.added) || !result.added || result.added < 1) throw new Error('add_unconfirmed')
      const msg = result.added === 1 ? 'Canción añadida a la cola.' : `${result.added} canciones añadidas.`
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

  const results = kind === 'tracks' ? catalog?.tracks : kind === 'albums' ? catalog?.albums : catalog?.artists
  const visibleQueue = [...(state?.queue || []), ...moreQueue]
  const available = !!state?.active && ['ready', 'live'].includes(connection) && !controlPending && !working
  const totalLength = state?.current?.length || 1
  const progressPct = Math.min(100, Math.max(0, (Math.min(elapsed, totalLength) / totalLength) * 100))

  const handleScrub = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!available || !state?.current?.length || state.current.isStream) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    action('seek', Math.round(ratio * state.current.length))
  }

  return (
    <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
      {(playerError || notice) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 9,
            background: playerError ? 'rgba(225,29,72,0.1)' : 'rgba(255,255,255,0.04)',
            border: `1px solid ${playerError ? 'rgba(225,29,72,0.3)' : 'var(--border)'}`,
            fontSize: 13,
          }}
          role={playerError ? 'alert' : 'status'}
        >
          <span>{playerError || notice}</span>
          {connection === 'denied' && (
            <button type="button" className="secondary" style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }} onClick={verify}>
              Verificar permisos
            </button>
          )}
        </div>
      )}

      <section className="sp-stage" aria-labelledby="music-hero-title">
        {/* Top Spotify Hero Stage */}
        <div
          className="sp-hero"
          style={
            state?.active && state.current?.artworkUrl
              ? {
                  background: `linear-gradient(180deg, rgba(225,29,72,0.14) 0%, rgba(16,17,22,0.97) 100%)`,
                }
              : undefined
          }
        >
          {state?.active && state.current?.artworkUrl ? (
            <img
              src={state.current.artworkUrl}
              alt={state.current.title}
              width={204}
              height={204}
              referrerPolicy="no-referrer"
              className="sp-artwork"
            />
          ) : (
            <div
              className="sp-artwork"
              style={{
                display: 'grid',
                placeItems: 'center',
                background: 'linear-gradient(145deg, #1b1520, #0d0e13)',
                border: '1px solid var(--border)',
              }}
            >
              <img
                src="/wild-joker.png"
                alt="OBEY Audio"
                width={84}
                height={84}
                style={{ width: 84, height: 84, borderRadius: 20, opacity: 0.9, objectFit: 'cover' }}
              />
            </div>
          )}

          <div style={{ minWidth: 0, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span className={state?.active && !state.paused ? 'obey-dot-live' : 'obey-dot-warn'} />
                <span>{state?.active ? (state.paused ? 'En pausa' : 'Sonando en Discord') : 'Reproductor en espera'}</span>
                {state?.voiceChannelId ? (
                  <span style={{ color: 'var(--muted)' }}>
                    · #{voiceChannels.find(c => c.id === state.voiceChannelId)?.name || 'Voz'}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                className="secondary"
                onClick={openLibrary}
                style={{ minHeight: 32, padding: '4px 11px', fontSize: 12.5 }}
              >
                <Library size={14} /> Mi biblioteca
              </button>
            </div>

            <div>
              <h1 id="music-hero-title" style={{ fontSize: 'clamp(22px, 2.8vw, 32px)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {state?.active && state.current ? state.current.title : `${guild.name} · Música`}
              </h1>
              <p style={{ marginTop: 4, fontSize: 14.5, color: 'var(--muted)' }}>
                {state?.active && state.current
                  ? `${state.current.author}${state.current.sourceName ? ` · ${state.current.sourceName}` : ''}`
                  : 'Busca canciones, álbumes o playlists desde Spotify, Apple Music y YouTube Music.'}
              </p>
            </div>

            {/* Scrubber & Transport */}
            {state?.active && state.current ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <div
                    className="sp-scrubber"
                    onClick={handleScrub}
                    role="slider"
                    aria-label="Posición de la pista"
                    aria-valuemin={0}
                    aria-valuemax={Math.floor(totalLength / 1000)}
                    aria-valuenow={Math.floor(elapsed / 1000)}
                  >
                    <div className="sp-scrubber-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div className="obey-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)', marginTop: 5 }}>
                    <span>{duration(elapsed)}</span>
                    <span>{duration(state.current.length)}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.shuffle ? 'active' : ''}`}
                      disabled={!available}
                      aria-label="Mezclar cola"
                      onClick={() => action('shuffle')}
                      style={{ minHeight: 32, padding: '4px 10px' }}
                    >
                      <Shuffle size={14} />
                    </button>
                    <button type="button" className="icon-button" style={{ width: 36, height: 36 }} disabled={!available || !state.historyLength} aria-label="Anterior" onClick={() => action('previous')}>
                      <SkipBack size={17} />
                    </button>
                    <button type="button" className="play-button" style={{ width: 42, height: 42 }} disabled={!available} aria-label={state.paused ? 'Reanudar' : 'Pausar'} onClick={() => action('pause')}>
                      {state.paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
                    </button>
                    <button type="button" className="icon-button" style={{ width: 36, height: 36 }} disabled={!available} aria-label="Siguiente" onClick={() => action('skip')}>
                      <SkipForward size={17} />
                    </button>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.loop !== 'none' ? 'active' : ''}`}
                      disabled={!available}
                      onClick={() => action('loop', state.loop === 'none' ? 'track' : state.loop === 'track' ? 'queue' : 'none')}
                      style={{ minHeight: 32, padding: '4px 10px' }}
                    >
                      {state.loop === 'track' ? <Repeat1 size={14} /> : <Repeat size={14} />}
                      {state.loop === 'none' ? 'Repetir' : state.loop === 'track' ? 'Pista' : 'Cola'}
                    </button>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.autoplay ? 'active' : ''}`}
                      disabled={!available}
                      onClick={() => action('autoplay')}
                      style={{ minHeight: 32, padding: '4px 10px' }}
                    >
                      <Sparkles size={13} /> Autoplay
                    </button>
                    <button type="button" className="icon-button" style={{ width: 34, height: 34 }} disabled={!available} aria-label="Detener" onClick={() => action('stop')}>
                      <Square size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button type="button" className="icon-button" style={{ width: 32, height: 32 }} aria-label="Bajar volumen" disabled={!available} onClick={() => action('volume', Math.max(0, state.volume - 10))}>
                      {state.volume === 0 ? <VolumeX size={15} /> : <Volume1 size={15} />}
                    </button>
                    <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)', minWidth: 38, textAlign: 'center' }}>
                      {state.volume}%
                    </span>
                    <button type="button" className="icon-button" style={{ width: 32, height: 32 }} aria-label="Subir volumen" disabled={!available} onClick={() => action('volume', Math.min(200, state.volume + 10))}>
                      <Volume2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="primary" onClick={() => setTab('search')}>
                  <Search size={15} /> Buscar música ahora
                </button>
                <button type="button" className="secondary" onClick={openLibrary}>
                  <Library size={15} /> Elegir desde biblioteca
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Tabs: Queue | Lyrics | Search */}
        <nav className="sp-tabs" aria-label="Vistas del reproductor">
          <button type="button" className={`sp-tab ${tab === 'queue' ? 'active' : ''}`} onClick={() => setTab('queue')}>
            <ListMusic size={15} />
            Cola ({state?.queueTotal ?? visibleQueue.length})
          </button>
          <button type="button" className={`sp-tab ${tab === 'lyrics' ? 'active' : ''}`} onClick={() => setTab('lyrics')}>
            <FileText size={15} />
            Letra sincronizada
          </button>
          <button type="button" className={`sp-tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>
            <Search size={15} />
            Explorar y añadir
          </button>
        </nav>

        {/* Tab Bodies */}
        <div style={{ padding: 20, display: 'grid', gap: 16 }}>
          {tab === 'queue' && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                  {visibleQueue.length ? `Mostrando ${visibleQueue.length} de ${state?.queueTotal ?? visibleQueue.length} pistas siguientes` : 'La cola siguiente está vacía'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {state?.active && visibleQueue.length > 0 && (
                    <button type="button" className="secondary" style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }} disabled={!available} onClick={() => action('clearqueue')}>
                      <Trash2 size={13} /> Vaciar cola
                    </button>
                  )}
                  <button type="button" className="secondary" style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }} onClick={() => setTab('search')}>
                    <Plus size={13} /> Añadir pista
                  </button>
                </div>
              </div>

              {visibleQueue.length ? (
                <div className="ln-panel">
                  {visibleQueue.map((item, index) => (
                    <div key={`${index}:${item.title}`} className="ln-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                        <span className="obey-mono" style={{ width: 24, fontSize: 12, color: 'var(--muted)', textAlign: 'center', flex: 'none' }}>
                          {index + 1}
                        </span>
                        <img
                          src={item.artworkUrl || '/img/music-placeholder.svg'}
                          alt=""
                          width={38}
                          height={38}
                          loading="lazy"
                          style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover', flex: 'none' }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.title}
                          </strong>
                          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.author}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
                        <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{duration(item.length)}</span>
                        <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 9px', fontSize: 12 }} disabled={!available} onClick={() => action('jump', index + 1)}>
                          <Play size={12} /> Tocar
                        </button>
                        <button type="button" className="icon-button" style={{ width: 30, height: 30, color: 'var(--accent)' }} aria-label={`Quitar ${item.title}`} disabled={!available} onClick={() => action('remove', index + 1)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: 36, textAlign: 'center', color: 'var(--muted)', border: '1px dashed var(--border)', borderRadius: 10 }}>
                  <Radio size={26} style={{ margin: '0 auto 8px', opacity: 0.7 }} />
                  <p style={{ fontSize: 13.5 }}>No hay más canciones en espera. Explora el catálogo para añadir temas a la cola.</p>
                </div>
              )}

              {state && state.queueTotal > visibleQueue.length && (
                <button type="button" className="secondary" disabled={queueLoading || connection === 'denied'} onClick={loadMore}>
                  {queueLoading ? 'Cargando cola…' : `Cargar más pistas (${visibleQueue.length} de ${state.queueTotal})`}
                </button>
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
                    <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                    <input
                      id="music-query"
                      type="search"
                      className="obey-field-input"
                      style={{ paddingLeft: 36 }}
                      maxLength={2000}
                      value={query}
                      onChange={event => setQuery(event.target.value)}
                      placeholder="Buscar canción, álbum, artista o URL…"
                      disabled={searching}
                      required
                    />
                  </div>
                  <button className="primary" disabled={searching || working || connection === 'denied'} type="submit">
                    {searching ? 'Buscando…' : 'Buscar'}
                  </button>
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
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </form>

              {!state?.voiceChannelId && (
                <div style={{ display: 'grid', gap: 6 }}>
                  <label htmlFor="music-voice" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                    Canal de voz para reproducir
                  </label>
                  <select id="music-voice" className="obey-field-select" value={voiceChannelId} onChange={event => setVoiceChannelId(event.target.value)}>
                    <option value="">Selecciona un canal de voz...</option>
                    {voiceChannels.map(channel => (
                      <option key={channel.id} value={channel.id}>
                        🔊 {channel.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {searching && (
                <div style={{ display: 'grid', gap: 8 }} role="status">
                  <div className="obey-skeleton" style={{ height: 54 }} />
                  <div className="obey-skeleton" style={{ height: 54 }} />
                  <div className="obey-skeleton" style={{ height: 54 }} />
                </div>
              )}

              {catalog && (
                <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                  {results?.length
                    ? `${results.length} resultados`
                    : catalog.statuses?.[kind] === 'unsupported'
                      ? 'Esta fuente no admite este tipo de búsqueda.'
                      : 'No encontramos coincidencias para tu búsqueda.'}
                </p>
              )}

              {results?.length ? (
                <div className="ln-panel">
                  {results.map((item, index) => (
                    <div key={`${item.uri}:${index}`} className="ln-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                        <img
                          src={item.artworkUrl || '/img/music-placeholder.svg'}
                          alt=""
                          width={42}
                          height={42}
                          loading="lazy"
                          style={{ width: 42, height: 42, borderRadius: 7, objectFit: 'cover', flex: 'none' }}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.title}
                          </strong>
                          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.author}
                            {item.length ? ` · ${duration(item.length)}` : ''}
                            {item.sourceName ? ` · ${item.sourceName}` : ''}
                          </span>
                        </div>
                      </div>
                      {kind === 'tracks' ? (
                        <button type="button" className="secondary" style={{ minHeight: 32, padding: '4px 11px', fontSize: 12.5 }} disabled={working || connection === 'denied'} onClick={() => add(item)}>
                          <Plus size={13} /> Añadir
                        </button>
                      ) : (
                        <button type="button" className="secondary" style={{ minHeight: 32, padding: '4px 11px', fontSize: 12.5 }} disabled={working || connection === 'denied'} onClick={() => preview(item)}>
                          Explorar
                        </button>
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
                    <div className="ln-panel">
                      {detail.tracks.map((item, index) => (
                        <div key={`${item.uri}:${index}`} className="ln-row">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                            <span className="obey-mono" style={{ width: 22, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>{index + 1}</span>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <strong style={{ display: 'block', fontSize: 13.5 }}>{item.title}</strong>
                              <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>{item.author}</span>
                            </div>
                          </div>
                          <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} disabled={working || connection === 'denied'} onClick={() => add(item)}>
                            <Plus size={12} /> Añadir
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ color: 'var(--muted)', fontSize: 13 }}>Sin pistas disponibles para esta colección.</p>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
