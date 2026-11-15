'use client'

import { ArrowUpRight, Disc3, Library, Pause, Play, Radio, SkipBack, SkipForward, Square, Volume1, Volume2, VolumeX } from 'lucide-react'
import { duration, type Guild } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'

export type MusicSession = ReturnType<typeof useMusic>

const labels = {
  loading: 'Conectando…',
  ready: 'Sincronizado',
  live: 'En vivo',
  offline: 'Desconectado',
  denied: 'Sin permiso',
}

export function Glyph({ name }: { name: string }) {
  return <img className="glyph" src={`/obey-icons/icon_${name}.svg`} alt="" width={18} height={18} />
}

export function MusicPanel({
  guild,
  csrfToken,
  verify,
  openLibrary,
  openMusic,
  session,
}: {
  guild: Guild
  csrfToken: string
  verify: () => void
  openLibrary?: () => void
  openMusic?: () => void
  session?: MusicSession
}) {
  if (session) {
    return (
      <MusicPanelView
        guild={guild}
        music={session}
        verify={verify}
        openLibrary={openLibrary}
        openMusic={openMusic}
      />
    )
  }
  return (
    <StandaloneMusicPanel
      guild={guild}
      csrfToken={csrfToken}
      verify={verify}
      openLibrary={openLibrary}
      openMusic={openMusic}
    />
  )
}

function StandaloneMusicPanel(props: {
  guild: Guild
  csrfToken: string
  verify: () => void
  openLibrary?: () => void
  openMusic?: () => void
}) {
  const music = useMusic(props.guild.id, props.csrfToken)
  return <MusicPanelView guild={props.guild} music={music} verify={props.verify} openLibrary={props.openLibrary} openMusic={props.openMusic} />
}

function MusicPanelView({
  guild,
  music,
  verify,
  openLibrary,
  openMusic,
}: {
  guild: Guild
  music: MusicSession
  verify: () => void
  openLibrary?: () => void
  openMusic?: () => void
}) {
  const { state, connection, error, pending, action, reconnect } = music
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
    <section className="ln-panel" aria-labelledby="music-title" style={{ position: 'relative' }}>
      {state?.active && state.current?.artworkUrl ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            height: 150,
            backgroundImage: `url(${state.current.artworkUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: 'blur(42px)',
            opacity: 0.16,
            pointerEvents: 'none',
          }}
        />
      ) : null}

      <div className="ln-panel-head" style={{ position: 'relative', zIndex: 1 }}>
        <h2 id="music-title" style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 7, margin: 0 }}>
          <Radio size={15} style={{ color: 'var(--signal)' }} />
          Ahora sonando
        </h2>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted)' }} role="status">
          <span
            className={connection === 'live' || connection === 'ready' ? 'obey-dot-live' : 'obey-dot-warn'}
          />
          {labels[connection]}
        </span>
      </div>

      <div style={{ padding: 16, display: 'grid', gap: 14, position: 'relative', zIndex: 1 }}>
        {error ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'rgba(225,29,72,0.08)', border: '1px solid rgba(225,29,72,0.25)', fontSize: 12.5 }} role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="secondary"
              style={{ minHeight: 28, padding: '3px 10px', fontSize: 12 }}
              onClick={connection === 'denied' ? verify : reconnect}
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {connection === 'loading' && !state ? (
          <div className="obey-skeleton" style={{ height: 92 }} role="status" aria-label="Cargando reproductor" />
        ) : !state?.active ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '8px 2px' }}>
            <div style={{ width: 64, height: 64, borderRadius: 10, background: 'var(--raised)', border: '1px solid var(--border)', display: 'grid', placeItems: 'center', flex: 'none' }}>
              <Disc3 size={28} style={{ color: 'var(--muted)' }} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: 'block', fontSize: 14.5 }}>Cola en reposo</strong>
              <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                Busca temas en Spotify, Apple Music o YT Music desde el reproductor.
              </p>
            </div>
            <a className="primary" style={{ minHeight: 34, padding: '6px 12px', fontSize: 12.5, flex: 'none' }} href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic}>
              Abrir
            </a>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              {state.current?.artworkUrl ? (
                <img
                  src={state.current.artworkUrl}
                  alt={state.current.title}
                  width={76}
                  height={76}
                  referrerPolicy="no-referrer"
                  style={{ width: 76, height: 76, borderRadius: 9, objectFit: 'cover', flex: 'none', boxShadow: '0 10px 26px rgba(0,0,0,0.45)' }}
                />
              ) : (
                <div style={{ width: 76, height: 76, borderRadius: 9, background: 'var(--raised)', border: '1px solid var(--border)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <Disc3 size={30} style={{ color: 'var(--muted)' }} />
                </div>
              )}

              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 15.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {state.current?.title}
                </strong>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 10 }}>
                  {state.current?.author}
                </span>
                <div style={{ height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                  <div style={{ width: `${progressPct}%`, height: '100%', background: '#f4f4f6', transition: 'width .2s linear' }} />
                </div>
                <div className="obey-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                  <span>{duration(elapsed)}</span>
                  <span>{duration(state.current?.length || 0)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button className="icon-button" style={{ width: 34, height: 34 }} disabled={!available || !state.historyLength} aria-label="Anterior" onClick={() => action('previous')}>
                  <SkipBack size={16} />
                </button>
                <button className="play-button" style={{ width: 36, height: 36 }} disabled={!available} aria-label={state.paused ? 'Reanudar' : 'Pausar'} onClick={() => action('pause')}>
                  {state.paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
                </button>
                <button className="icon-button" style={{ width: 34, height: 34 }} disabled={!available} aria-label="Siguiente" onClick={() => action('skip')}>
                  <SkipForward size={16} />
                </button>
                <button className="icon-button" style={{ width: 34, height: 34 }} disabled={!available} aria-label="Detener" onClick={() => action('stop')}>
                  <Square size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button className="icon-button" style={{ width: 30, height: 30 }} disabled={!available || state.volume === 0} aria-label="Bajar volumen" onClick={() => action('volume', Math.max(0, state.volume - 10))}>
                  {state.volume === 0 ? <VolumeX size={14} /> : <Volume1 size={14} />}
                </button>
                <span className="obey-mono" style={{ fontSize: 11.5, color: 'var(--muted)', minWidth: 34, textAlign: 'center' }}>{state.volume}%</span>
                <button className="icon-button" style={{ width: 30, height: 30 }} disabled={!available || state.volume >= 200} aria-label="Subir volumen" onClick={() => action('volume', Math.min(200, state.volume + 10))}>
                  <Volume2 size={14} />
                </button>
              </div>
            </div>

            {state.queue.length ? (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--muted)' }}>
                  <span>Siguiente en cola</span>
                  <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic} style={{ color: 'var(--text)', fontWeight: 500 }}>
                    Ver ({state.queueTotal}) →
                  </a>
                </div>
                {state.queue.slice(0, 3).map((track, i) => (
                  <div key={`${i}:${track.title}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12.5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      <span className="obey-mono" style={{ color: 'var(--muted)', marginRight: 8 }}>{i + 1}</span>
                      {track.title}
                    </span>
                    <span className="obey-mono" style={{ fontSize: 11.5, color: 'var(--muted)', flex: 'none' }}>{duration(track.length)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
          <a href={`/panel/?server=${guild.id}&view=library`} onClick={handleOpenLibrary} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)' }}>
            <Library size={13} /> Mi biblioteca
          </a>
          <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent)', fontWeight: 600 }}>
            Abrir reproductor <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
    </section>
  )
}

export function PlayerDock({
  guild,
  music,
  openMusic,
  openLibrary,
}: {
  guild: Guild
  music: MusicSession
  openMusic: (tab?: 'queue' | 'lyrics' | 'search') => void
  openLibrary: () => void
}) {
  const { state, connection, pending, action } = music
  const elapsed = useElapsed(state)
  if (!state?.active || !state.current) return null

  const available = ['ready', 'live'].includes(connection) && !pending
  const totalLen = state.current.length || 1
  const progressPct = Math.min(100, Math.max(0, (Math.min(elapsed, totalLen) / totalLen) * 100))

  return (
    <aside className="sp-dock" aria-label="Reproductor persistente">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {state.current.artworkUrl ? (
          <img
            src={state.current.artworkUrl}
            alt=""
            width={44}
            height={44}
            referrerPolicy="no-referrer"
            style={{ width: 44, height: 44, borderRadius: 6, objectFit: 'cover', flex: 'none' }}
          />
        ) : (
          <div style={{ width: 44, height: 44, borderRadius: 6, background: 'var(--raised)', display: 'grid', placeItems: 'center', flex: 'none' }}>
            <Disc3 size={20} style={{ color: 'var(--muted)' }} />
          </div>
        )}
        <button
          type="button"
          onClick={() => openMusic('queue')}
          style={{ border: 0, background: 'transparent', padding: 0, textAlign: 'left', color: 'inherit', minWidth: 0 }}
        >
          <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {state.current.title}
          </strong>
          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {state.current.author} · {guild.name}
          </span>
        </button>
      </div>

      <div className="sp-dock-center" style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="icon-button" style={{ width: 32, height: 32 }} disabled={!available || !state.historyLength} aria-label="Anterior" onClick={() => action('previous')}>
            <SkipBack size={15} />
          </button>
          <button type="button" className="play-button" style={{ width: 34, height: 34 }} disabled={!available} aria-label={state.paused ? 'Reanudar' : 'Pausar'} onClick={() => action('pause')}>
            {state.paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button" style={{ width: 32, height: 32 }} disabled={!available} aria-label="Siguiente" onClick={() => action('skip')}>
            <SkipForward size={15} />
          </button>
        </div>
        <div style={{ width: '100%', maxWidth: 420, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="obey-mono" style={{ fontSize: 11, color: 'var(--muted)', minWidth: 34, textAlign: 'right' }}>{duration(elapsed)}</span>
          <div style={{ flex: 1, height: 4, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <div style={{ width: `${progressPct}%`, height: '100%', background: '#f4f4f6' }} />
          </div>
          <span className="obey-mono" style={{ fontSize: 11, color: 'var(--muted)', minWidth: 34 }}>{duration(state.current.length)}</span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => openMusic('lyrics')}>
          Letra
        </button>
        <button type="button" className="secondary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={openLibrary}>
          Biblioteca
        </button>
        <button type="button" className="primary" style={{ minHeight: 30, padding: '3px 10px', fontSize: 12 }} onClick={() => openMusic('queue')}>
          Expandir
        </button>
      </div>
    </aside>
  )
}
