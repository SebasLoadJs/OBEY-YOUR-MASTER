'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock, Heart, HeartOff, Library, ListMusic, Play, RefreshCw, Search, Trophy } from 'lucide-react'
import { useLibrary } from '../lib/use-library'
import { filterTracks, type LibraryTrack } from '../lib/library-state'
import { duration, type Guild } from '../lib/player-state'

type Collection = 'liked' | 'playlists' | 'recent' | 'top' | 'playlist'

const COLLECTION_ITEMS: Array<{ id: 'liked' | 'playlists' | 'recent' | 'top'; label: string; icon: typeof Heart }> = [
  { id: 'liked', label: 'Tus Me gusta', icon: Heart },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'recent', label: 'Recientes', icon: Clock },
  { id: 'top', label: 'Top del servidor', icon: Trophy },
]

const labels = {
  liked: 'Tus Me gusta',
  playlists: 'Playlists',
  recent: 'Recientes',
  top: 'Top del servidor',
  playlist: 'Playlist',
}

export function LibraryPanel({
  userId,
  guild,
  csrfToken,
  verify,
  onEditingChange,
}: {
  userId: string
  guild: Guild
  csrfToken: string
  verify: () => void
  onEditingChange: (dirty: boolean, pending: boolean) => void
}) {
  const [collection, setCollection] = useState<Collection>('liked')
  const [playlistId, setPlaylistId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const library = useLibrary(userId, guild.id, csrfToken, collection === 'playlist' ? playlistId : null)
  const alert = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    const requested = search.get('collection')
    const id = search.get('playlist')
    if (requested === 'playlist' && id && /^[a-f0-9]{24}$/i.test(id)) {
      setCollection('playlist')
      setPlaylistId(id)
    } else if (requested === 'liked' || requested === 'playlists' || requested === 'recent' || requested === 'top') {
      setCollection(requested)
    }
  }, [])

  useEffect(() => {
    onEditingChange(false, library.pending)
  }, [library.pending, onEditingChange])

  useEffect(() => () => onEditingChange(false, false), [onEditingChange])

  useEffect(() => {
    if (library.error) alert.current?.focus()
  }, [library.error])

  const choose = (next: Collection, id: string | null = null) => {
    if (library.pending) return
    setCollection(next)
    setPlaylistId(id)
    setQuery('')
    setPage(1)
    const params = new URLSearchParams({ server: guild.id, view: 'library', collection: next })
    if (id) params.set('playlist', id)
    window.history.replaceState(null, '', '/panel/?' + params.toString())
  }

  const tracks =
    collection === 'liked'
      ? library.data?.liked
      : collection === 'recent'
        ? library.data?.recent
        : collection === 'top'
          ? library.data?.top.tracks
          : library.detail?.tracks

  const filteredTracks = useMemo(() => filterTracks(tracks || [], query), [tracks, query])
  const playlists = (library.data?.playlists || []).filter(item =>
    item.name.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es'))
  )
  const total = collection === 'playlists' ? playlists.length : filteredTracks.length
  const pages = Math.max(1, Math.ceil(total / 20))
  const currentPage = Math.min(page, pages)
  const offset = (currentPage - 1) * 20
  const available = !library.pending && !library.blocked && !library.loading && !library.denied
  const title =
    collection === 'playlist'
      ? library.data?.playlists.find(item => item.id === playlistId)?.name || 'Playlist no disponible'
      : labels[collection]

  return (
    <section className="panel-card" aria-labelledby="library-title" aria-busy={library.loading || library.pending} style={{ display: 'grid', gap: 18 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="library-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Library size={18} style={{ color: 'var(--signal)' }} />
            Mi biblioteca
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Tus canciones y playlists personales. El top muestra la actividad de <strong>{guild.name}</strong>.
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          disabled={library.loading || library.pending}
          onClick={library.denied ? verify : library.refresh}
        >
          <RefreshCw size={14} />
          {library.denied ? 'Volver a verificar' : 'Actualizar'}
        </button>
      </header>

      {library.error && (
        <div className="studio-banner studio-banner-error" role="alert" tabIndex={-1} ref={alert}>
          <span>{library.error}</span>
          <a href={`/panel/?server=${guild.id}&view=music`} style={{ color: 'var(--accent)', fontWeight: 600 }}>
            Abrir reproductor →
          </a>
        </div>
      )}

      {library.loading && !library.data ? (
        <div style={{ display: 'grid', gap: 10 }} role="status">
          <div className="obey-skeleton" style={{ height: 48 }} />
          <div className="obey-skeleton" style={{ height: 72 }} />
          <div className="obey-skeleton" style={{ height: 72 }} />
        </div>
      ) : null}

      {library.data && (
        <>
          <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} aria-label="Colecciones de la biblioteca">
            {COLLECTION_ITEMS.map(({ id, label, icon: Icon }) => {
              const pressed = collection === id || (id === 'playlists' && collection === 'playlist')
              return (
                <button
                  key={id}
                  type="button"
                  className={`studio-chip-btn ${pressed ? 'active' : ''}`}
                  aria-pressed={pressed}
                  disabled={library.pending}
                  onClick={() => choose(id)}
                >
                  <Icon size={14} />
                  {label}
                  {id === 'liked' ? <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{library.data!.liked.length}</span> : null}
                </button>
              )
            })}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              {collection === 'playlist' && (
                <button type="button" className="text-button" disabled={library.pending} onClick={() => choose('playlists')}>
                  ← Volver a playlists
                </button>
              )}
              <h3 style={{ margin: 0, fontSize: 17 }}>{title}</h3>
              <p style={{ margin: '3px 0 0', color: 'var(--muted)', fontSize: 13 }}>
                {collection === 'liked'
                  ? 'Colección automática sincronizada con Discord.'
                  : collection === 'recent'
                    ? 'Tus últimas 100 entradas de reproducción.'
                    : collection === 'top'
                      ? 'Las canciones más reproducidas en este servidor.'
                      : collection === 'playlist'
                        ? 'Playlist personal'
                        : 'Abre una playlist para consultar sus canciones.'}
              </p>
            </div>
            {collection === 'liked' && (
              <button
                type="button"
                className="primary"
                style={{ minHeight: 38, fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 7 }}
                disabled={!available || !library.data.liked.some(track => track.playable)}
                onClick={library.playLiked}
              >
                <Play size={14} fill="currentColor" /> Reproducir Tus Me gusta
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
              <input
                id="library-search"
                type="search"
                className="obey-field-input"
                style={{ paddingLeft: 36 }}
                maxLength={200}
                value={query}
                onChange={event => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
                placeholder={collection === 'playlists' ? 'Buscar playlist...' : 'Filtrar por título o artista...'}
              />
            </div>
            <span role="status" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {total} {collection === 'playlists' ? 'playlists' : 'canciones'}
            </span>
          </div>

          {library.status ? (
            <p role="status" style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>
              {library.status}
            </p>
          ) : null}

          {collection === 'playlists' ? (
            playlists.length ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                {playlists.slice(offset, offset + 20).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    className={`studio-bento-item ${item.automatic ? 'active' : ''}`}
                    disabled={library.pending}
                    onClick={() => choose(item.automatic ? 'liked' : 'playlist', item.automatic ? null : item.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          display: 'grid',
                          placeItems: 'center',
                          background: item.automatic ? 'rgba(255,59,78,0.16)' : 'rgba(88,101,242,0.16)',
                          color: item.automatic ? 'var(--accent)' : 'var(--action)',
                        }}
                      >
                        {item.automatic ? <Heart size={16} /> : <ListMusic size={16} />}
                      </span>
                      <div style={{ textAlign: 'left', minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 14 }}>{item.name}</strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                          {item.automatic ? library.data!.liked.length : item.trackCount} canciones
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="studio-empty-deck">
                <span>No hay playlists que coincidan con esta búsqueda.</span>
              </div>
            )
          ) : library.detailLoading && collection === 'playlist' ? (
            <p role="status" style={{ color: 'var(--muted)' }}>
              Cargando las canciones de la playlist…
            </p>
          ) : library.detailError && collection === 'playlist' ? (
            <p role="alert" style={{ color: '#ffb1ad' }}>
              {library.detailError}
            </p>
          ) : filteredTracks.length ? (
            <ol className="studio-track-list" start={offset + 1}>
              {filteredTracks.slice(offset, offset + 20).map((track, index) => (
                <TrackRow
                  key={`${offset + index}:${track.key}`}
                  track={track}
                  number={offset + index + 1}
                  removable={collection === 'liked'}
                  available={available}
                  play={() => library.play(track)}
                  remove={() => library.unlike(track)}
                />
              ))}
            </ol>
          ) : (
            <div className="studio-empty-deck">
              {collection === 'liked' ? <Heart size={28} style={{ color: 'var(--signal)' }} /> : <ListMusic size={28} style={{ color: 'var(--action)' }} />}
              <strong>
                {query.trim()
                  ? 'Sin resultados para tu filtro'
                  : collection === 'liked'
                    ? 'Aquí aparecerán Tus Me gusta'
                    : 'Todavía no hay canciones en esta colección'}
              </strong>
              <span>
                {query.trim()
                  ? 'Prueba otro título o artista.'
                  : 'Usa el botón de favorito mientras suena música en Discord o en la web.'}
              </span>
            </div>
          )}

          {pages > 1 && (
            <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }} aria-label="Páginas de la biblioteca">
              <button type="button" className="secondary" disabled={library.pending || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                Anterior
              </button>
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                Página {currentPage} de {pages}
              </span>
              <button type="button" className="secondary" disabled={library.pending || currentPage >= pages} onClick={() => setPage(currentPage + 1)}>
                Siguiente
              </button>
            </nav>
          )}

          {collection === 'top' && (
            <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }} aria-labelledby="library-listeners-title">
              <h3 id="library-listeners-title" style={{ margin: '0 0 10px', fontSize: 15 }}>
                Oyentes más activos
              </h3>
              {library.data.top.users.length ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                  {library.data.top.users.map((user, index) => (
                    <div
                      key={`${index}:${user.suffix}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: 'var(--muted)' }}>Usuario {user.suffix}</span>
                      <strong>{user.playCount} rep.</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>Aún no hay datos de oyentes en este servidor.</p>
              )}
            </section>
          )}
        </>
      )}
    </section>
  )
}

function TrackRow({
  track,
  number,
  removable,
  available,
  play,
  remove,
}: {
  track: LibraryTrack
  number: number
  removable: boolean
  available: boolean
  play: () => void
  remove: () => void
}) {
  return (
    <li className="studio-track-row">
      <span className="obey-mono" style={{ width: 24, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }} aria-hidden="true">
        {number}
      </span>
      <img
        src={track.artworkUrl || '/img/music-placeholder.svg'}
        alt=""
        width={44}
        height={44}
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ width: 44, height: 44, borderRadius: 9, objectFit: 'cover', flex: 'none' }}
        onError={event => {
          if (!event.currentTarget.src.endsWith('/img/music-placeholder.svg')) event.currentTarget.src = '/img/music-placeholder.svg'
        }}
      />
      <div style={{ minWidth: 0, flex: 1 }}>
        <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {track.title}
        </strong>
        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {track.author} · {track.isStream ? 'En directo' : track.length > 0 ? duration(track.length) : 'Duración desconocida'}
          {track.playCount > 0 ? ` · ${track.playCount} rep.` : ''}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 4, flex: 'none' }}>
        <button type="button" className="icon-button" disabled={!available || !track.playable} aria-label={`Reproducir ${track.title}`} onClick={play}>
          <Play size={16} />
        </button>
        {removable && (
          <button
            type="button"
            className="icon-button"
            disabled={!available || !track.key}
            aria-label={`Quitar ${track.title} de Tus Me gusta`}
            onClick={remove}
          >
            <HeartOff size={16} />
          </button>
        )}
      </div>
    </li>
  )
}
