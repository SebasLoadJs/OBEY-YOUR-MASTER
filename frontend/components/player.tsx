'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, request } from '../lib/api'
import { duration, imageURL, type Guild, type Track } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'
import { MusicExtras } from './music-extras'

type Kind = 'tracks' | 'albums' | 'artists'
type Source = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube'
type Item = { title: string; author: string; uri: string; artworkUrl: string | null; length: number; sourceName: string }
type Catalog = { tracks: Item[]; albums: Item[]; artists: Item[]; statuses?: Record<string, string>; issues?: Record<string, { reason?: string }> }
type VoiceChannel = { id: string; name: string }
const kinds: { id: Kind; label: string }[] = [{ id: 'tracks', label: 'Canciones' }, { id: 'albums', label: 'Álbumes' }, { id: 'artists', label: 'Artistas' }]
const errorText = (reason: unknown) => reason instanceof ApiError && ([401, 403].includes(reason.status) || reason.code === 'no_permission')
  ? 'No pude verificar tus permisos. Vuelve a abrir el panel.' : 'No pude confirmar la operación. Revisa el estado antes de repetirla.'
const rows = (value: unknown, limit = 50): Item[] => Array.isArray(value) ? value.slice(0, limit).flatMap((row: unknown) => {
  if (!row || typeof row !== 'object') return []
  const item = row as Record<string, unknown>
  if (typeof item.title !== 'string' || typeof item.uri !== 'string' || !item.uri || item.uri.length > 2000) return []
  return [{ title: item.title.slice(0, 256), author: typeof item.author === 'string' ? item.author.slice(0, 256) : 'Artista desconocido',
    uri: item.uri, artworkUrl: imageURL(item.artworkUrl), length: typeof item.length === 'number' && item.length > 0 ? item.length : 0,
    sourceName: typeof item.sourceName === 'string' ? item.sourceName : '' }]
}) : []
const queueRows = (value: unknown): Track[] => Array.isArray(value) ? value.slice(0, 100).flatMap((row: unknown) => {
  if (!row || typeof row !== 'object') return []
  const item = row as Record<string, unknown>
  if (typeof item.title !== 'string' || typeof item.author !== 'string') return []
  return [{ title: item.title.slice(0, 256), author: item.author.slice(0, 256), artworkUrl: imageURL(item.artworkUrl),
    length: typeof item.length === 'number' && Number.isFinite(item.length) && item.length > 0 ? item.length : 0, elapsed: 0,
    uri: typeof item.uri === 'string' ? item.uri : null, identifier: typeof item.identifier === 'string' ? item.identifier : null,
    sourceName: typeof item.sourceName === 'string' ? item.sourceName : '', isStream: item.isStream === true }]
}) : []

export function MusicWorkspace({ guild, csrfToken, openLibrary, verify }: { guild: Guild; csrfToken: string; openLibrary: () => void; verify: () => void }) {
  const { state, connection, error: playerError, pending: controlPending, action, reconnect } = useMusic(guild.id, csrfToken)
  const elapsed = useElapsed(state)
  const [query, setQuery] = useState(''), [kind, setKind] = useState<Kind>('tracks'), [source, setSource] = useState<Source>('auto')
  const [catalog, setCatalog] = useState<Catalog | null>(null), [detail, setDetail] = useState<{ title: string; tracks: Item[] } | null>(null)
  const [searching, setSearching] = useState(false), [working, setWorking] = useState(false), [notice, setNotice] = useState('')
  const [voiceChannels, setVoiceChannels] = useState<VoiceChannel[]>([]), [voiceChannelId, setVoiceChannelId] = useState('')
  const [moreQueue, setMoreQueue] = useState<Track[]>([]), [queueLoading, setQueueLoading] = useState(false)
  const [seekSeconds, setSeekSeconds] = useState('')
  const requestId = useRef(0), busy = useRef(false)
  const queueIdentity = `${state?.sessionId || ''}:${state?.revision ?? -1}`
  const latestQueueIdentity = useRef(queueIdentity)
  latestQueueIdentity.current = queueIdentity
  useEffect(() => { setMoreQueue([]) }, [state?.sessionId, state?.revision])
  useEffect(() => { setSeekSeconds('') }, [state?.playbackId])
  useEffect(() => {
    const controller = new AbortController()
    request<{ channels?: VoiceChannel[] }>(`/api/player/${guild.id}/voice-channels`, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted && Array.isArray(data.channels)) setVoiceChannels(data.channels.filter(row => /^\d{17,20}$/.test(row.id) && typeof row.name === 'string'))
    }).catch(() => {})
    return () => { controller.abort(); requestId.current++ }
  }, [guild.id])
  const search = async (event: FormEvent) => {
    event.preventDefault()
    const text = query.trim()
    if (!text || text.length > 2000 || busy.current || connection === 'denied') return
    const id = ++requestId.current
    busy.current = true; setSearching(true); setNotice(''); setDetail(null); setCatalog(null)
    try {
      const data = await request<Catalog>(`/api/player/${guild.id}/search`, { csrfToken, signal: AbortSignal.timeout(15000), body: { query: text, kind, source } })
      if (id !== requestId.current) return
      setCatalog({ tracks: rows(data.tracks), albums: rows(data.albums), artists: rows(data.artists), statuses: data.statuses, issues: data.issues })
      if (data.statuses?.[kind] === 'unavailable') setNotice('Este proveedor no respondió. Puedes probar otra fuente.')
    } catch (reason) { if (id === requestId.current) setNotice(errorText(reason)) }
    finally { busy.current = false; if (id === requestId.current) setSearching(false) }
  }
  const preview = async (item: Item) => {
    if (working) return
    setWorking(true); setDetail(null); setNotice('')
    try {
      if (kind === 'albums') {
        const result = await request<{ title?: string; tracks?: Item[] }>(`/api/player/${guild.id}/preview`, { csrfToken, signal: AbortSignal.timeout(20000), body: { uri: item.uri } })
        setDetail({ title: result.title || item.title, tracks: rows(result.tracks, 500) })
      } else {
        const result = await request<{ artist?: Item; tracks?: Item[]; availability?: string }>(`/api/player/${guild.id}/search`, { csrfToken, signal: AbortSignal.timeout(20000), body: { query: item.uri, kind: 'artist', source: item.sourceName } })
        setDetail({ title: result.artist?.title || item.title, tracks: rows(result.tracks) })
        if (result.availability === 'top_tracks_unavailable') setNotice('Este proveedor no ofrece canciones populares para el artista.')
      }
    } catch (reason) { setNotice(errorText(reason)) }
    finally { setWorking(false) }
  }
  const add = async (item: Item) => {
    if (working || controlPending || connection === 'denied') return
    const channel = state?.voiceChannelId || voiceChannelId
    if (!channel) { setNotice('Elige un canal de voz para empezar.'); return }
    setWorking(true); setNotice('Confirmando el envío a la cola…')
    try {
      const result = await request<{ added?: number }>(`/api/player/${guild.id}/add`, { csrfToken, signal: AbortSignal.timeout(45000), body: { uri: item.uri, voiceChannelId: channel } })
      if (!Number.isSafeInteger(result.added) || !result.added || result.added < 1) throw new Error('add_unconfirmed')
      setNotice(result.added === 1 ? 'Canción añadida.' : `${result.added} canciones añadidas.`)
      reconnect()
    } catch (reason) { setNotice(errorText(reason)) }
    finally { setWorking(false) }
  }
  const loadMore = async () => {
    if (!state?.active || queueLoading || connection === 'denied') return
    const offset = state.queue.length + moreQueue.length, identity = queueIdentity
    setQueueLoading(true)
    try {
      const data = await request<{ revision: number; offset: number; total: number; tracks: unknown }>(`/api/player/${guild.id}/queue?offset=${offset}&limit=50`, { signal: AbortSignal.timeout(10000) })
      if (latestQueueIdentity.current !== identity || data.revision !== state.revision || data.offset !== offset || data.total !== state.queueTotal) throw Error('queue_changed')
      const next = queueRows(data.tracks)
      if (!next.length) throw Error('queue_unavailable')
      setMoreQueue(current => latestQueueIdentity.current === identity ? [...current, ...next] : current)
    } catch (reason) { setNotice(errorText(reason)) }
    finally { setQueueLoading(false) }
  }
  const results = kind === 'tracks' ? catalog?.tracks : kind === 'albums' ? catalog?.albums : catalog?.artists
  const visibleQueue = [...(state?.queue || []), ...moreQueue]
  const available = !!state?.active && ['ready', 'live'].includes(connection) && !controlPending && !working
  return <div className="music-workspace">
    <header className="settings-heading"><div><h2>Música de {guild.name}</h2><p>Busca canciones y colecciones, escucha y ordena la cola desde este servidor.</p></div><button className="secondary" onClick={openLibrary}>Tu biblioteca</button></header>
    {(playerError || notice) && <div className="music-notice" role={playerError ? 'alert' : 'status'}><p>{playerError || notice}</p>{connection === 'denied' && <button className="secondary" onClick={verify}>Volver a verificar</button>}</div>}
    <section className="music-search" aria-labelledby="music-search-title"><h3 id="music-search-title">Explorar música</h3>
      <form onSubmit={search}><div className="music-field"><label htmlFor="music-query">Canción, álbum o artista</label><input id="music-query" type="search" maxLength={2000} value={query} onChange={event => setQuery(event.target.value)} placeholder="¿Qué quieres escuchar?" disabled={searching} required /></div>
        <div className="music-field music-source-field"><label htmlFor="music-source">Fuente</label><select id="music-source" value={source} disabled={searching} onChange={event => setSource(event.target.value as Source)}><option value="auto">Automática</option><option value="spotify">Spotify</option><option value="applemusic">Apple Music</option><option value="ytmusic">YouTube Music</option><option value="youtube">YouTube</option></select></div>
        <button className="primary" disabled={searching || working || connection === 'denied'} type="submit">{searching ? 'Buscando…' : 'Buscar'}</button></form>
      <nav className="music-kinds" aria-label="Tipo de búsqueda">{kinds.map(item => <button key={item.id} disabled={searching || working} aria-pressed={kind === item.id} onClick={() => { setKind(item.id); setCatalog(null); setDetail(null); setNotice('') }}>{item.label}</button>)}</nav>
      {!state?.voiceChannelId && <div className="music-channel"><label htmlFor="music-voice">Canal de voz para iniciar la música</label><select id="music-voice" value={voiceChannelId} onChange={event => setVoiceChannelId(event.target.value)}><option value="">Elige un canal</option>{voiceChannels.map(channel => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</select></div>}
      {searching && <p role="status">Consultando el catálogo…</p>}
      {catalog && <div role="status">{results?.length ? `${results.length} resultados` : catalog.statuses?.[kind] === 'unsupported' ? 'Esta fuente no admite este tipo de búsqueda.' : 'No hay resultados para esta búsqueda.'}</div>}
      {results?.length ? <ul className="music-results">{results.map((item, index) => <li key={`${item.uri}:${index}`}><img src={item.artworkUrl || '/img/music-placeholder.svg'} alt="" width={56} height={56} loading="lazy" /><div><strong>{item.title}</strong><span>{item.author}{item.length ? ` · ${duration(item.length)}` : ''}</span><small>{item.sourceName}</small></div>{kind === 'tracks' ? <button className="secondary" disabled={working || connection === 'denied'} onClick={() => add(item)}>Añadir</button> : <button className="secondary" disabled={working || connection === 'denied'} onClick={() => preview(item)}>Abrir</button>}</li>)}</ul> : null}
      {detail && <section className="music-detail" aria-labelledby="music-detail-title"><h3 id="music-detail-title">{detail.title}</h3>{detail.tracks.length ? <ol className="music-results">{detail.tracks.map((item, index) => <li key={`${item.uri}:${index}`}><span>{index + 1}</span><div><strong>{item.title}</strong><span>{item.author}</span></div><button className="secondary" disabled={working || connection === 'denied'} onClick={() => add(item)}>Añadir</button></li>)}</ol> : <p>El proveedor no ha devuelto canciones para esta colección.</p>}</section>}
    </section>
    <section className="music-queue" aria-labelledby="music-queue-title"><div className="settings-heading"><div><h3 id="music-queue-title">Reproductor y cola</h3><p>{state?.active ? state.paused ? 'En pausa' : 'Sonando en tu servidor' : 'No hay reproducción activa.'}</p></div>{state?.active && <button className="secondary" disabled={!available} onClick={() => action('clearqueue')}>Vaciar cola</button>}</div>
      {state?.active && state.current && <div className="music-current"><img src={state.current.artworkUrl || '/img/music-placeholder.svg'} alt="" width={80} height={80} /><div><strong>{state.current.title}</strong><span>{state.current.author}</span><progress aria-label="Progreso de la canción" max={state.current.length || 1} value={Math.min(elapsed, state.current.length || 1)} /><small>{duration(elapsed)} / {duration(state.current.length)}</small></div></div>}
      {state?.active && <><div className="music-queue-controls"><button className="secondary" disabled={!available || !state.historyLength} onClick={() => action('previous')}>Anterior</button><button className="secondary" disabled={!available} onClick={() => action('pause')}>{state.paused ? 'Reanudar' : 'Pausar'}</button><button className="secondary" disabled={!available} onClick={() => action('skip')}>Saltar</button><button className="secondary" disabled={!available} onClick={() => action('loop', state.loop === 'none' ? 'track' : state.loop === 'track' ? 'queue' : 'none')}>Repetir: {state.loop === 'none' ? 'no' : state.loop === 'track' ? 'canción' : 'cola'}</button><button className="secondary" disabled={!available} onClick={() => action('shuffle')}>{state.shuffle ? 'Restaurar orden' : 'Mezclar'}</button><button className="secondary" disabled={!available} onClick={() => action('autoplay')}>Autoplay: {state.autoplay ? 'sí' : 'no'}</button><button className="secondary" disabled={!available} onClick={() => action('volume', Math.max(0, state.volume - 10))}>Volumen −</button><span aria-label={`Volumen ${state.volume} por ciento`}>{state.volume}%</span><button className="secondary" disabled={!available} onClick={() => action('volume', Math.min(200, state.volume + 10))}>Volumen +</button><button className="secondary" disabled={!available} onClick={() => action('stop')}>Detener</button></div><form className="music-seek" onSubmit={event => { event.preventDefault(); const seconds = Number(seekSeconds); if (Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= Math.floor((state.current?.length || 0) / 1000)) action('seek', seconds * 1000) }}><label htmlFor="music-seek-position">Ir al segundo</label><input id="music-seek-position" type="number" min="0" max={Math.floor((state.current?.length || 0) / 1000)} value={seekSeconds} onChange={event => setSeekSeconds(event.target.value)} disabled={!available || !state.current?.length || state.current.isStream} required /><button className="secondary" type="submit" disabled={!available || !seekSeconds || state.current?.isStream}>Ir</button></form><MusicExtras guildId={guild.id} csrfToken={csrfToken} current={state.current} playbackId={state.playbackId} elapsed={elapsed} available={available} /></>}
      {controlPending && <p role="status">Confirmando el control…</p>}
      {visibleQueue.length ? <ol className="music-results">{visibleQueue.map((item, index) => <li key={`${index}:${item.title}`}><span>{index + 1}</span><div><strong>{item.title}</strong><span>{item.author}</span></div><button className="secondary" disabled={!available} onClick={() => action('jump', index + 1)}>Reproducir</button><button className="secondary" disabled={!available} onClick={() => action('remove', index + 1)}>Quitar</button></li>)}</ol> : <p className="muted">La cola está vacía.</p>}
      {state && state.queueTotal > visibleQueue.length && <button className="secondary music-load-more" disabled={queueLoading || connection === 'denied'} onClick={loadMore}>{queueLoading ? 'Cargando cola…' : `Ver más pistas (${visibleQueue.length} de ${state.queueTotal})`}</button>}
    </section>
  </div>
}
