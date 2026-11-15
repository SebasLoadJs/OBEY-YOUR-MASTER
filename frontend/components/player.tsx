'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Disc3,
  Library,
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
import { MusicExtras } from './music-extras'

type Kind = 'tracks' | 'albums' | 'artists'
type Source = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube'
type Item = { title: string; author: string; uri: string; artworkUrl: string | null; length: number; sourceName: string }
type Catalog = { tracks: Item[]; albums: Item[]; artists: Item[]; statuses?: Record<string, string>; issues?: Record<string, { reason?: string }> }
type VoiceChannel = { id: string; name: string }

const kinds: { id: Kind; label: string }[] = [
  { id: 'tracks', label: 'Canciones' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'artists', label: 'Artistas' },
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
}: {
  guild: Guild
  csrfToken: string
  openLibrary: () => void
  verify: () => void
}) {
  const { state, connection, error: playerError, pending: controlPending, action, reconnect } = useMusic(guild.id, csrfToken)
  const elapsed = useElapsed(state)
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
  const [seekSeconds, setSeekSeconds] = useState('')
  const requestId = useRef(0)
  const busy = useRef(false)
  const queueIdentity = `${state?.sessionId || ''}:${state?.revision ?? -1}`
  const latestQueueIdentity = useRef(queueIdentity)
  latestQueueIdentity.current = queueIdentity

  useEffect(() => {
    setMoreQueue([])
  }, [state?.sessionId, state?.revision])

  useEffect(() => {
    setSeekSeconds('')
  }, [state?.playbackId])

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
      if (data.statuses?.[kind] === 'unavailable') setNotice('Este proveedor no respondió. Puedes probar otra fuente.')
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
      setNotice('Elige un canal de voz para empezar.')
      toast.info('Selecciona primero un canal de voz.')
      return
    }
    setWorking(true)
    setNotice('Confirmando el envío a la cola…')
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

  return (
    <div style={{ display: 'grid', gap: 18, minWidth: 0 }}>
      {/* Top Header Strip */}
      <div className="panel-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, padding: '18px 22px' }}>
        <div>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 19 }}>
            <Radio size={18} style={{ color: 'var(--signal)' }} />
            Estudio Musical · {guild.name}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Explora Spotify, Apple Music o YouTube Music y controla la cola sin recargar.
          </p>
        </div>
        <button type="button" className="secondary" onClick={openLibrary} style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
          <Library size={15} /> Tu biblioteca
        </button>
      </div>

      {(playerError || notice) && (
        <div
          className="studio-banner"
          role={playerError ? 'alert' : 'status'}
        >
          <p style={{ margin: 0, fontSize: 13.5 }}>{playerError || notice}</p>
          {connection === 'denied' && (
            <button type="button" className="secondary" style={{ minHeight: 34, padding: '4px 12px', fontSize: 12.5 }} onClick={verify}>
              Volver a verificar
            </button>
          )}
        </div>
      )}

      <div className="studio-player-layout">
        {/* Left: Live Deck & Queue */}
        <section className="panel-card" aria-labelledby="music-queue-title" style={{ position: 'relative', overflow: 'hidden', display: 'grid', gap: 18 }}>
          {state?.active && state.current?.artworkUrl ? (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: -50,
                backgroundImage: `url(${state.current.artworkUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'blur(54px) saturate(1.4)',
                opacity: 0.16,
                pointerEvents: 'none',
              }}
            />
          ) : null}

          <div style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 id="music-queue-title" style={{ margin: 0, fontSize: 17 }}>
                  Reproductor y cola
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>
                  {state?.active ? (state.paused ? 'En pausa' : 'Sonando en vivo en Discord') : 'Listo para recibir una pista'}
                </p>
              </div>
              {state?.active && (
                <button
                  type="button"
                  className="secondary"
                  style={{ minHeight: 34, padding: '5px 12px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  disabled={!available}
                  onClick={() => action('clearqueue')}
                >
                  <Trash2 size={13} /> Vaciar cola
                </button>
              )}
            </div>

            {state?.active && state.current ? (
              <div className="studio-deck-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                  {state.current.artworkUrl ? (
                    <img
                      src={state.current.artworkUrl}
                      alt=""
                      width={88}
                      height={88}
                      style={{ width: 88, height: 88, borderRadius: 14, objectFit: 'cover', flex: 'none', boxShadow: '0 14px 30px rgba(0,0,0,0.45)' }}
                    />
                  ) : (
                    <div className="artwork artwork-placeholder" style={{ width: 88, height: 88, borderRadius: 14 }}>
                      <Disc3 size={34} style={{ color: 'var(--accent)' }} />
                    </div>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="obey-pill obey-pill-ok" style={{ padding: '2px 9px', fontSize: 11, marginBottom: 6 }}>
                      <span className="obey-dot-live" />
                      {state.paused ? 'Pausado' : 'En directo'}
                      {!state.paused ? (
                        <span className="obey-eq obey-eq-live" style={{ width: 18, height: 11, gap: 2 }} aria-hidden="true">
                          <span style={{ height: '70%' }} />
                          <span style={{ height: '100%' }} />
                          <span style={{ height: '55%' }} />
                        </span>
                      ) : null}
                    </span>
                    <strong style={{ display: 'block', fontSize: 18, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {state.current.title}
                    </strong>
                    <span style={{ display: 'block', color: 'var(--muted)', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {state.current.author}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${progressPct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: 'linear-gradient(90deg, var(--action), var(--signal))',
                        transition: 'width 250ms linear',
                      }}
                    />
                  </div>
                  <progress
                    aria-label="Progreso de la canción"
                    max={totalLength}
                    value={Math.min(elapsed, totalLength)}
                    style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 1, height: 1 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)', marginTop: 6 }}>
                    <span>{duration(elapsed)}</span>
                    <span>{duration(state.current.length)}</span>
                  </div>
                </div>

                {/* Transport Controls */}
                <div className="studio-transport">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="icon-button"
                      title="Anterior"
                      aria-label="Anterior"
                      disabled={!available || !state.historyLength}
                      onClick={() => action('previous')}
                    >
                      <SkipBack size={17} />
                    </button>
                    <button
                      type="button"
                      className="play-button"
                      aria-label={state.paused ? 'Reanudar' : 'Pausar'}
                      disabled={!available}
                      onClick={() => action('pause')}
                      style={{
                        borderRadius: 12,
                        background: 'linear-gradient(135deg, var(--signal), var(--action))',
                        boxShadow: '0 8px 22px rgba(255,59,78,0.28)',
                      }}
                    >
                      {state.paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
                    </button>
                    <button type="button" className="icon-button" title="Saltar" aria-label="Saltar" disabled={!available} onClick={() => action('skip')}>
                      <SkipForward size={17} />
                    </button>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.loop !== 'none' ? 'active' : ''}`}
                      disabled={!available}
                      onClick={() => action('loop', state.loop === 'none' ? 'track' : state.loop === 'track' ? 'queue' : 'none')}
                    >
                      {state.loop === 'track' ? <Repeat1 size={14} /> : <Repeat size={14} />}
                      {state.loop === 'none' ? 'Repetir' : state.loop === 'track' ? 'Pista' : 'Cola'}
                    </button>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.shuffle ? 'active' : ''}`}
                      disabled={!available}
                      onClick={() => action('shuffle')}
                    >
                      <Shuffle size={14} />
                      {state.shuffle ? 'Mezclado' : 'Mezclar'}
                    </button>
                    <button
                      type="button"
                      className={`studio-chip-btn ${state.autoplay ? 'active' : ''}`}
                      disabled={!available}
                      onClick={() => action('autoplay')}
                    >
                      <Sparkles size={14} />
                      Autoplay
                    </button>
                    <button type="button" className="icon-button" title="Detener" aria-label="Detener" disabled={!available} onClick={() => action('stop')}>
                      <Square size={15} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Volumen menos"
                      disabled={!available}
                      onClick={() => action('volume', Math.max(0, state.volume - 10))}
                    >
                      {state.volume === 0 ? <VolumeX size={16} /> : <Volume1 size={16} />}
                    </button>
                    <span className="obey-mono" style={{ fontSize: 12.5, minWidth: 40, textAlign: 'center' }} aria-label={`Volumen ${state.volume} por ciento`}>
                      {state.volume}%
                    </span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Volumen más"
                      disabled={!available}
                      onClick={() => action('volume', Math.min(200, state.volume + 10))}
                    >
                      <Volume2 size={16} />
                    </button>

                    <form
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 6 }}
                      onSubmit={event => {
                        event.preventDefault()
                        const seconds = Number(seekSeconds)
                        if (Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= Math.floor((state.current?.length || 0) / 1000)) {
                          action('seek', seconds * 1000)
                        }
                      }}
                    >
                      <input
                        id="music-seek-position"
                        type="number"
                        className="obey-field-input"
                        style={{ width: 82, padding: '6px 10px', minHeight: 34, fontSize: 12.5 }}
                        placeholder="Seg..."
                        min="0"
                        max={Math.floor((state.current?.length || 0) / 1000)}
                        value={seekSeconds}
                        onChange={event => setSeekSeconds(event.target.value)}
                        disabled={!available || !state.current?.length || state.current.isStream}
                        required
                      />
                      <button
                        className="secondary"
                        type="submit"
                        style={{ minHeight: 34, padding: '4px 10px', fontSize: 12.5 }}
                        disabled={!available || !seekSeconds || state.current?.isStream}
                      >
                        Ir
                      </button>
                    </form>
                  </div>
                </div>

                <MusicExtras
                  guildId={guild.id}
                  csrfToken={csrfToken}
                  current={state.current}
                  playbackId={state.playbackId}
                  elapsed={elapsed}
                  available={available}
                />
              </div>
            ) : (
              <div className="studio-empty-deck">
                <Disc3 size={34} style={{ color: 'var(--signal)', opacity: 0.8 }} />
                <strong>Sin reproducción activa</strong>
                <span>Busca una canción a la derecha o inicia desde tu biblioteca.</span>
              </div>
            )}

            {controlPending && (
              <p role="status" style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
                Confirmando el control…
              </p>
            )}

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ fontSize: 13.5 }}>En cola ({state?.queueTotal ?? visibleQueue.length})</strong>
              </div>
              {visibleQueue.length ? (
                <ol className="studio-track-list">
                  {visibleQueue.map((item, index) => (
                    <li key={`${index}:${item.title}`} className="studio-track-row">
                      <span className="obey-mono" style={{ width: 22, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
                        {index + 1}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title}
                        </strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.author}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                          disabled={!available}
                          onClick={() => action('jump', index + 1)}
                        >
                          <Play size={12} style={{ marginRight: 4 }} /> Tocar
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          style={{ minHeight: 32, padding: '4px 8px', color: '#ff8a96' }}
                          aria-label={`Quitar ${item.title}`}
                          disabled={!available}
                          onClick={() => action('remove', index + 1)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>La cola está vacía.</p>
              )}

              {state && state.queueTotal > visibleQueue.length && (
                <button
                  type="button"
                  className="secondary"
                  style={{ marginTop: 12, width: '100%' }}
                  disabled={queueLoading || connection === 'denied'}
                  onClick={loadMore}
                >
                  {queueLoading ? 'Cargando cola…' : `Ver más pistas (${visibleQueue.length} de ${state.queueTotal})`}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right: Catalog Explorer */}
        <section className="panel-card" aria-labelledby="music-search-title" style={{ display: 'grid', gap: 16 }}>
          <div>
            <h3 id="music-search-title" style={{ margin: 0, fontSize: 17 }}>
              Explorar música
            </h3>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>
              Añade pistas, álbumes o artistas directamente a la cola.
            </p>
          </div>

          <form onSubmit={search} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 150px', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <input
                  id="music-query"
                  type="search"
                  className="obey-field-input"
                  style={{ paddingLeft: 36 }}
                  maxLength={2000}
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="¿Qué quieres escuchar?"
                  disabled={searching}
                  required
                />
              </div>
              <select
                id="music-source"
                className="obey-field-select"
                value={source}
                disabled={searching}
                onChange={event => setSource(event.target.value as Source)}
              >
                <option value="auto">Automática</option>
                <option value="spotify">Spotify</option>
                <option value="applemusic">Apple Music</option>
                <option value="ytmusic">YT Music</option>
                <option value="youtube">YouTube</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label="Tipo de búsqueda">
                {kinds.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`studio-chip-btn ${kind === item.id ? 'active' : ''}`}
                    disabled={searching || working}
                    aria-pressed={kind === item.id}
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
              </nav>

              <button
                className="primary"
                style={{ minHeight: 38, padding: '6px 16px', fontSize: 13.5 }}
                disabled={searching || working || connection === 'denied'}
                type="submit"
              >
                {searching ? 'Buscando…' : 'Buscar'}
              </button>
            </div>
          </form>

          {!state?.voiceChannelId && (
            <div style={{ display: 'grid', gap: 6 }}>
              <label htmlFor="music-voice" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                Canal de voz para iniciar reproducción
              </label>
              <select
                id="music-voice"
                className="obey-field-select"
                value={voiceChannelId}
                onChange={event => setVoiceChannelId(event.target.value)}
              >
                <option value="">Elige un canal de voz...</option>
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
              <div className="obey-skeleton" style={{ height: 56 }} />
              <div className="obey-skeleton" style={{ height: 56 }} />
              <div className="obey-skeleton" style={{ height: 56 }} />
            </div>
          )}

          {catalog && (
            <div role="status" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {results?.length
                ? `${results.length} resultados`
                : catalog.statuses?.[kind] === 'unsupported'
                  ? 'Esta fuente no admite este tipo de búsqueda.'
                  : 'No hay resultados para esta búsqueda.'}
            </div>
          )}

          {results?.length ? (
            <ul className="studio-track-list">
              {results.map((item, index) => (
                <li key={`${item.uri}:${index}`} className="studio-track-row">
                  <img
                    src={item.artworkUrl || '/img/music-placeholder.svg'}
                    alt=""
                    width={46}
                    height={46}
                    loading="lazy"
                    style={{ width: 46, height: 46, borderRadius: 9, objectFit: 'cover', flex: 'none' }}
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
                  {kind === 'tracks' ? (
                    <button
                      type="button"
                      className="secondary"
                      style={{ minHeight: 34, padding: '5px 12px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      disabled={working || connection === 'denied'}
                      onClick={() => add(item)}
                    >
                      <Plus size={14} /> Añadir
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      style={{ minHeight: 34, padding: '5px 12px', fontSize: 12.5 }}
                      disabled={working || connection === 'denied'}
                      onClick={() => preview(item)}
                    >
                      Abrir
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}

          {detail && (
            <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'grid', gap: 10 }} aria-labelledby="music-detail-title">
              <h4 id="music-detail-title" style={{ margin: 0, fontSize: 15 }}>
                {detail.title}
              </h4>
              {detail.tracks.length ? (
                <ol className="studio-track-list">
                  {detail.tracks.map((item, index) => (
                    <li key={`${item.uri}:${index}`} className="studio-track-row">
                      <span className="obey-mono" style={{ width: 22, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
                        {index + 1}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong style={{ display: 'block', fontSize: 13.5 }}>{item.title}</strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>{item.author}</span>
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
                        disabled={working || connection === 'denied'}
                        onClick={() => add(item)}
                      >
                        <Plus size={13} /> Añadir
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>El proveedor no ha devuelto canciones para esta colección.</p>
              )}
            </section>
          )}
        </section>
      </div>
    </div>
  )
}
