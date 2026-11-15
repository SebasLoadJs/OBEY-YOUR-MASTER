'use client'

import { Disc3, Pause, Play, Radio, SkipBack, SkipForward, Square, Volume1, Volume2 } from 'lucide-react'
import { duration, type Guild } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'

const labels = {
  loading: 'Conectando…',
  ready: 'Estado actualizado',
  live: 'En vivo',
  offline: 'Sin conexión',
  denied: 'Acceso sin verificar',
}

export function Glyph({ name }: { name: string }) {
  return <img className="glyph" src={`/obey-icons/icon_${name}.svg`} alt="" width={20} height={20} />
}

export function MusicPanel({
  guild,
  csrfToken,
  verify,
  openLibrary,
  openMusic,
}: {
  guild: Guild
  csrfToken: string
  verify: () => void
  openLibrary?: () => void
  openMusic?: () => void
}) {
  const { state, connection, error, pending, action, reconnect } = useMusic(guild.id, csrfToken)
  const elapsed = useElapsed(state)
  const available = !!state?.active && ['ready', 'live'].includes(connection) && !pending
  const totalLen = state?.current?.length || 1
  const progressPct = Math.min(100, Math.max(0, (Math.min(elapsed, totalLen) / totalLen) * 100))

  const handleOpenMusic = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (openMusic && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      openMusic()
    }
  }

  const handleOpenLibrary = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (openLibrary && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      openLibrary()
    }
  }

  return (
    <section
      className="music-panel"
      aria-labelledby="music-title"
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 18,
        border: '1px solid rgba(255,255,255,0.09)',
        background: 'rgba(20, 23, 34, 0.78)',
        backdropFilter: 'blur(20px)',
      }}
    >
      {state?.active && state.current?.artworkUrl ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: -40,
            backgroundImage: `url(${state.current.artworkUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(48px) saturate(1.4)',
            opacity: 0.22,
            pointerEvents: 'none',
          }}
        />
      ) : null}

      <div style={{ position: 'relative', zIndex: 1 }}>
        <header className="section-heading">
          <h2 id="music-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Radio size={18} style={{ color: 'var(--accent)' }} /> Música
          </h2>
          <span className={`connection ${connection}`} role="status">
            <span />
            {labels[connection]}
          </span>
        </header>

        {error ? (
          <div className="studio-banner studio-banner-error" role="alert">
            <p style={{ margin: 0 }}>{error}</p>
            <button
              type="button"
              className="secondary"
              style={{ minHeight: 32, padding: '4px 12px', fontSize: 12.5 }}
              onClick={connection === 'denied' ? verify : reconnect}
            >
              Volver a {connection === 'denied' ? 'verificar' : 'conectar'}
            </button>
          </div>
        ) : null}

        {connection === 'loading' && !state ? (
          <div className="player-empty" role="status">
            Cargando el estado del reproductor…
          </div>
        ) : !state?.active ? (
          <div className="player-empty">
            <Disc3 size={34} style={{ color: 'var(--accent)', opacity: 0.85 }} />
            <h3>{connection === 'offline' || connection === 'denied' ? 'El estado no está disponible' : 'Aquí empieza la próxima canción'}</h3>
            <p>
              {connection === 'offline' || connection === 'denied'
                ? 'Recupera la conexión para consultar la música.'
                : 'Abre el reproductor para buscar música y añadirla a la cola.'}
            </p>
            <a className="primary" href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic}>
              Abrir música
            </a>
          </div>
        ) : (
          <>
            <div
              className="now-playing"
              style={{
                padding: 18,
                borderRadius: 16,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                backdropFilter: 'blur(14px)',
              }}
            >
              {state.current?.artworkUrl ? (
                <img
                  className="artwork"
                  src={state.current.artworkUrl}
                  alt="Portada de la canción actual"
                  width={160}
                  height={160}
                  referrerPolicy="no-referrer"
                  style={{ borderRadius: 14, boxShadow: '0 16px 36px rgba(0,0,0,0.45)' }}
                />
              ) : (
                <div className="artwork artwork-placeholder" style={{ borderRadius: 14 }}>
                  <Disc3 size={42} />
                </div>
              )}

              <div className="track-details">
                <p className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      background: state.paused ? 'var(--warning)' : 'var(--success)',
                      boxShadow: state.paused ? 'none' : '0 0 10px var(--success)',
                    }}
                  />
                  {state.paused ? 'En pausa' : 'Sonando en vivo'}
                  {!state.paused ? (
                    <span className="obey-eq obey-eq-live" style={{ width: 22, height: 12, gap: 2 }} aria-hidden="true">
                      <span style={{ height: '75%' }} />
                      <span style={{ height: '100%' }} />
                      <span style={{ height: '55%' }} />
                    </span>
                  ) : null}
                </p>
                <h3 style={{ fontSize: 20, margin: '4px 0' }}>{state.current?.title}</h3>
                <p style={{ color: 'var(--muted)', marginBottom: 12 }}>{state.current?.author}</p>

                <div className="timeline">
                  <div
                    style={{
                      position: 'relative',
                      height: 6,
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.1)',
                      overflow: 'hidden',
                      marginBottom: 6,
                    }}
                  >
                    <div
                      style={{
                        width: `${progressPct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: 'linear-gradient(90deg, var(--action), var(--accent))',
                        transition: 'width 250ms linear',
                      }}
                    />
                  </div>
                  <progress
                    aria-label="Progreso de la canción"
                    value={Math.min(elapsed, totalLen)}
                    max={totalLen}
                    style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 1, height: 1 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)' }}>
                    <span>{duration(elapsed)}</span>
                    <span>{duration(state.current?.length || 0)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="player-controls" aria-label="Controles de música" style={{ marginTop: 14 }}>
              <button
                className="icon-button"
                disabled={!available || !state.historyLength}
                aria-label="Canción anterior"
                onClick={() => action('previous')}
              >
                <SkipBack size={18} />
              </button>
              <button
                className="play-button"
                disabled={!available}
                aria-label={state.paused ? 'Reanudar' : 'Pausar'}
                onClick={() => action('pause')}
                style={{
                  background: 'linear-gradient(135deg, var(--action), var(--accent))',
                  color: '#fff',
                  boxShadow: '0 8px 24px rgba(88, 101, 242, 0.4)',
                }}
              >
                {state.paused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
              </button>
              <button className="icon-button" disabled={!available} aria-label="Siguiente canción" onClick={() => action('skip')}>
                <SkipForward size={18} />
              </button>
              <button
                className="icon-button stop-button"
                disabled={!available}
                aria-label="Detener reproducción"
                onClick={() => action('stop')}
              >
                <Square size={16} />
              </button>
              <div className="volume-controls" aria-label="Volumen">
                <button
                  className="icon-button"
                  disabled={!available || state.volume === 0}
                  aria-label="Bajar volumen"
                  onClick={() => action('volume', Math.max(0, state.volume - 10))}
                >
                  <Volume1 size={18} />
                </button>
                <span aria-label={`Volumen ${state.volume} por ciento`}>{state.volume}%</span>
                <button
                  className="icon-button"
                  disabled={!available || state.volume >= 200}
                  aria-label="Subir volumen"
                  onClick={() => action('volume', Math.min(200, state.volume + 10))}
                >
                  <Volume2 size={18} />
                </button>
              </div>
            </div>

            <p className="action-status" role="status">
              {pending ? 'Confirmando el cambio…' : '\u00a0'}
            </p>

            <div className="queue-heading">
              <h3>A continuación</h3>
              <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic}>
                Ver toda la cola
              </a>
            </div>
            {state.queue.length ? (
              <ol className="queue-preview">
                {state.queue.slice(0, 5).map((track, i) => (
                  <li key={`${i}:${track.title}`}>
                    <span className="queue-number">{i + 1}</span>
                    <div>
                      <strong>{track.title}</strong>
                      <span>{track.author}</span>
                    </div>
                    <span>{duration(track.length)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted queue-empty">No hay más canciones en cola.</p>
            )}
          </>
        )}

        <footer className="music-footer">
          <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic}>
            Reproductor completo
          </a>
          <a href={`/panel/?server=${guild.id}&view=library`} onClick={handleOpenLibrary}>
            Tu biblioteca y Me gusta
          </a>
        </footer>
      </div>
    </section>
  )
}
