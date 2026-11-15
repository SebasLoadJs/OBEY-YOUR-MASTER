'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock, Heart, HeartOff, Library, ListMusic, Play, RefreshCw, Search, Trophy } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { filterTracks, type LibraryTrack } from '../lib/library-state'
import { duration, type Guild } from '../lib/player-state'
import { useLibrary } from '../lib/use-library'
import { Button, EmptyState, ErrorBanner, IconButton, Skeleton } from './ui'

type Collection = 'liked' | 'playlists' | 'recent' | 'top' | 'playlist'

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
  const { locale, t } = useI18n()
  const [collection, setCollection] = useState<Collection>('liked')
  const [playlistId, setPlaylistId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const library = useLibrary(userId, guild.id, csrfToken, collection === 'playlist' ? playlistId : null)
  const alert = useRef<HTMLDivElement>(null)

  const collectionItems: Array<{ id: 'liked' | 'playlists' | 'recent' | 'top'; label: string; icon: typeof Heart }> = [
    { id: 'liked', label: locale === 'en' ? 'Liked tracks' : 'Tus Me gusta', icon: Heart },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'recent', label: locale === 'en' ? 'Recently played' : 'Recientes', icon: Clock },
    { id: 'top', label: locale === 'en' ? 'Server top' : 'Top del servidor', icon: Trophy },
  ]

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
    item.name.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))
  )
  const total = collection === 'playlists' ? playlists.length : filteredTracks.length
  const pages = Math.max(1, Math.ceil(total / 20))
  const currentPage = Math.min(page, pages)
  const offset = (currentPage - 1) * 20
  const available = !library.pending && !library.blocked && !library.loading && !library.denied

  const title =
    collection === 'playlist'
      ? library.data?.playlists.find(item => item.id === playlistId)?.name || (locale === 'en' ? 'Playlist unavailable' : 'Playlist no disponible')
      : collectionItems.find(c => c.id === collection)?.label || 'Playlist'

  return (
    <section className="panel-card" aria-labelledby="library-title" aria-busy={library.loading || library.pending} style={{ display: 'grid', gap: 18 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="library-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Library size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            {t('view.library')}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            {locale === 'en' ? (
              <>Personal favorites & playlists. Server top reflects activity in <strong>{guild.name}</strong>.</>
            ) : (
              <>Tus canciones y playlists personales. El top muestra la actividad de <strong>{guild.name}</strong>.</>
            )}
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={library.loading || library.pending}
          onClick={library.denied ? verify : library.refresh}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {library.denied ? (locale === 'en' ? 'Re-verify' : 'Volver a verificar') : t('state.refresh')}
        </Button>
      </header>

      {library.error && (
        <div ref={alert} tabIndex={-1}>
          <ErrorBanner
            message={library.error}
            onRetry={library.denied ? verify : library.refresh}
            retryLabel={t('state.retry')}
          />
        </div>
      )}

      {library.loading && !library.data ? (
        <div style={{ display: 'grid', gap: 10 }} role="status">
          <Skeleton height={48} radius={10} />
          <Skeleton height={72} radius={10} />
          <Skeleton height={72} radius={10} />
        </div>
      ) : null}

      {library.data && (
        <>
          <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} aria-label={locale === 'en' ? 'Library collections' : 'Colecciones de la biblioteca'}>
            {collectionItems.map(({ id, label, icon: Icon }) => {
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
                  <Icon size={14} aria-hidden="true" />
                  {label}
                  {id === 'liked' ? <span className="ph-mono" style={{ color: 'var(--gold)', fontWeight: 700 }}>{library.data!.liked.length}</span> : null}
                </button>
              )
            })}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              {collection === 'playlist' && (
                <button type="button" className="text-button" disabled={library.pending} onClick={() => choose('playlists')}>
                  ← {locale === 'en' ? 'Back to playlists' : 'Volver a playlists'}
                </button>
              )}
              <h3 style={{ margin: 0, fontSize: 17 }}>{title}</h3>
              <p style={{ margin: '3px 0 0', color: 'var(--muted)', fontSize: 13 }}>
                {collection === 'liked'
                  ? locale === 'en'
                    ? 'Automatically synced with Discord.'
                    : 'Colección automática sincronizada con Discord.'
                  : collection === 'recent'
                    ? locale === 'en'
                      ? 'Your last 100 played tracks.'
                      : 'Tus últimas 100 entradas de reproducción.'
                    : collection === 'top'
                      ? locale === 'en'
                        ? 'Most played songs across this server.'
                        : 'Las canciones más reproducidas en este servidor.'
                      : collection === 'playlist'
                        ? locale === 'en'
                          ? 'Personal playlist'
                          : 'Playlist personal'
                        : locale === 'en'
                          ? 'Open any playlist to inspect its tracks.'
                          : 'Abre una playlist para consultar sus canciones.'}
              </p>
            </div>
            {collection === 'liked' && (
              <Button
                variant="primary"
                size="sm"
                disabled={!available || !library.data.liked.some(track => track.playable)}
                onClick={library.playLiked}
              >
                <Play size={14} fill="currentColor" aria-hidden="true" /> {locale === 'en' ? 'Play Liked' : 'Reproducir Tus Me gusta'}
              </Button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={15} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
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
                placeholder={collection === 'playlists' ? (locale === 'en' ? 'Search playlist…' : 'Buscar playlist…') : locale === 'en' ? 'Filter by title or artist…' : 'Filtrar por título o artista…'}
              />
            </div>
            <span role="status" className="ph-mono" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
              {total} {collection === 'playlists' ? 'playlists' : locale === 'en' ? 'tracks' : 'canciones'}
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
                          background: item.automatic ? 'rgba(244,63,94,0.14)' : 'rgba(59,130,246,0.14)',
                          color: item.automatic ? '#fda4af' : 'var(--accent)',
                        }}
                      >
                        {item.automatic ? <Heart size={16} aria-hidden="true" /> : <ListMusic size={16} aria-hidden="true" />}
                      </span>
                      <div style={{ textAlign: 'left', minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 14 }}>{item.name}</strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                          {item.automatic ? library.data!.liked.length : item.trackCount} {locale === 'en' ? 'tracks' : 'canciones'}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                jokerBadge="/brand/badges/obey_badge_music.png"
                title={locale === 'en' ? 'No playlists matched' : 'Sin playlists coincidentes'}
                description={locale === 'en' ? 'Try another search keyword.' : 'Prueba con otro término de búsqueda.'}
              />
            )
          ) : library.detailLoading && collection === 'playlist' ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <Skeleton height={52} radius={8} />
              <Skeleton height={52} radius={8} />
            </div>
          ) : library.detailError && collection === 'playlist' ? (
            <ErrorBanner message={library.detailError} />
          ) : filteredTracks.length ? (
            <ol className="ph-track-table" start={offset + 1} style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {filteredTracks.slice(offset, offset + 20).map((track, index) => (
                <TrackRow
                  key={`${offset + index}:${track.key}`}
                  track={track}
                  number={offset + index + 1}
                  removable={collection === 'liked'}
                  available={available}
                  locale={locale}
                  play={() => library.play(track)}
                  remove={() => library.unlike(track)}
                />
              ))}
            </ol>
          ) : (
            <EmptyState
              jokerBadge="/brand/badges/obey_badge_music.png"
              title={
                query.trim()
                  ? locale === 'en'
                    ? 'No matching tracks'
                    : 'Sin resultados para tu filtro'
                  : collection === 'liked'
                    ? locale === 'en'
                      ? 'Your Liked songs appear here'
                      : 'Aquí aparecerán Tus Me gusta'
                    : locale === 'en'
                      ? 'Collection empty'
                      : 'Todavía no hay canciones en esta colección'
              }
              description={
                query.trim()
                  ? locale === 'en'
                    ? 'Try another title or artist.'
                    : 'Prueba otro título o artista.'
                  : locale === 'en'
                    ? 'Tap the favorite button while listening in Discord or the Web Studio.'
                    : 'Usa el botón de favorito mientras suena música en Discord o en la web.'
              }
            />
          )}

          {pages > 1 && (
            <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }} aria-label={locale === 'en' ? 'Library pagination' : 'Páginas de la biblioteca'}>
              <Button size="sm" variant="secondary" disabled={library.pending || currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                {t('music.prev')}
              </Button>
              <span className="ph-mono" style={{ fontSize: 13, color: 'var(--muted)' }}>
                {currentPage} / {pages}
              </span>
              <Button size="sm" variant="secondary" disabled={library.pending || currentPage >= pages} onClick={() => setPage(currentPage + 1)}>
                {t('music.skip')}
              </Button>
            </nav>
          )}

          {collection === 'top' && (
            <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }} aria-labelledby="library-listeners-title">
              <h3 id="library-listeners-title" style={{ margin: '0 0 10px', fontSize: 15 }}>
                {locale === 'en' ? 'Most active listeners' : 'Oyentes más activos'}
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
                        background: 'var(--bg)',
                        border: '1px solid var(--border)',
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: 'var(--muted)' }}>{locale === 'en' ? 'User' : 'Usuario'} {user.suffix}</span>
                      <strong className="ph-mono">{user.playCount}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                  {locale === 'en' ? 'No listener stats recorded yet.' : 'Aún no hay datos de oyentes en este servidor.'}
                </p>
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
  locale,
  play,
  remove,
}: {
  track: LibraryTrack
  number: number
  removable: boolean
  available: boolean
  locale: 'es' | 'en'
  play: () => void
  remove: () => void
}) {
  return (
    <li className="ph-track-row">
      <span className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }} aria-hidden="true">
        {number}
      </span>
      <img
        src={track.artworkUrl || '/img/music-placeholder.svg'}
        alt=""
        width={42}
        height={42}
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ width: 42, height: 42, borderRadius: 8, objectFit: 'cover' }}
        onError={event => {
          if (!event.currentTarget.src.endsWith('/img/music-placeholder.svg')) event.currentTarget.src = '/img/music-placeholder.svg'
        }}
      />
      <div style={{ minWidth: 0 }}>
        <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {track.title}
        </strong>
        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {track.author} · {track.isStream ? (locale === 'en' ? 'Live' : 'En directo') : track.length > 0 ? duration(track.length) : '—'}
          {track.playCount > 0 ? ` · ${track.playCount}×` : ''}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <IconButton size="sm" variant="secondary" disabled={!available || !track.playable} label={`${locale === 'en' ? 'Play' : 'Reproducir'} ${track.title}`} onClick={play}>
          <Play size={15} aria-hidden="true" />
        </IconButton>
        {removable && (
          <IconButton
            size="sm"
            variant="ghost"
            disabled={!available || !track.key}
            label={`${locale === 'en' ? 'Remove' : 'Quitar'} ${track.title}`}
            onClick={remove}
          >
            <HeartOff size={15} aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </li>
  )
}
