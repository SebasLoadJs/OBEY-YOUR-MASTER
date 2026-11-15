'use client'

import { ArrowUpRight, Disc3, Library, Pause, Play, Radio, SkipBack, SkipForward, Square, Volume1, Volume2, VolumeX } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { duration, type Guild } from '../lib/player-state'
import { useElapsed, useMusic } from '../lib/use-music'
import { Button, ErrorBanner, IconButton, Skeleton, SliderControl, StatusBadge } from './ui'

export type MusicSession = ReturnType<typeof useMusic>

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
  const { locale, t } = useI18n()
  const { state, connection, error, pending, action, reconnect } = music
  const elapsed = useElapsed(state)
  const available = !!state?.active && ['ready', 'live'].includes(connection) && !pending
  const totalLen = state?.current?.length || 1

  const connLabel =
    connection === 'live'
      ? locale === 'en'
        ? 'Live'
        : 'En vivo'
      : connection === 'ready'
        ? t('state.synced')
        : connection === 'loading'
          ? locale === 'en'
            ? 'Connecting…'
            : 'Conectando…'
          : connection === 'denied'
            ? locale === 'en'
              ? 'No permission'
              : 'Sin permiso'
            : locale === 'en'
              ? 'Offline'
              : 'Desconectado'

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
      <div className="ln-panel-head" style={{ position: 'relative', zIndex: 1 }}>
        <h2 id="music-title" style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 7, margin: 0 }}>
          <Radio size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          {locale === 'en' ? 'Now Playing' : 'Ahora sonando'}
        </h2>
        <StatusBadge tone={connection === 'live' || connection === 'ready' ? 'live' : 'gold'} dot>
          {connLabel}
        </StatusBadge>
      </div>

      <div style={{ padding: 16, display: 'grid', gap: 14, position: 'relative', zIndex: 1 }}>
        {error ? (
          <ErrorBanner
            message={error}
            onRetry={connection === 'denied' ? verify : reconnect}
            retryLabel={t('state.retry')}
          />
        ) : null}

        {connection === 'loading' && !state ? (
          <Skeleton height={92} radius={10} />
        ) : !state?.active ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '6px 2px', flexWrap: 'wrap' }}>
            <img
              src="/brand/badges/obey_badge_music.png"
              alt=""
              width={56}
              height={56}
              style={{ width: 56, height: 56, borderRadius: 12, border: '1px solid var(--border-cobalt)', flex: 'none' }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: 'block', fontSize: 14.5 }}>{t('music.idleTitle')}</strong>
              <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: '2px 0 0' }}>{t('music.idleDesc')}</p>
            </div>
            <a className="ph-btn ph-btn-primary ph-btn-sm" href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic}>
              {locale === 'en' ? 'Open Studio' : 'Abrir estudio'}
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
                  style={{ width: 76, height: 76, borderRadius: 10, objectFit: 'cover', flex: 'none', border: '1px solid var(--border-gold)' }}
                />
              ) : (
                <div style={{ width: 76, height: 76, borderRadius: 10, background: 'var(--raised)', border: '1px solid var(--border-cobalt)', display: 'grid', placeItems: 'center', flex: 'none' }}>
                  <Disc3 size={30} aria-hidden="true" style={{ color: 'var(--accent)' }} />
                </div>
              )}

              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 15.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {state.current?.title}
                </strong>
                <span style={{ display: 'block', fontSize: 12.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: 6 }}>
                  {state.current?.author}
                </span>
                <SliderControl
                  label={locale === 'en' ? 'Playback progress' : 'Progreso de reproducción'}
                  value={Math.min(elapsed, totalLen)}
                  max={totalLen}
                  step={5000}
                  disabled={!available || !state.current?.length || state.current.isStream}
                  valueText={`${duration(elapsed)} / ${duration(state.current?.length || 0)}`}
                  onSeek={nextMs => action('seek', nextMs)}
                />
                <div className="ph-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  <span>{duration(elapsed)}</span>
                  <span>{duration(state.current?.length || 0)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconButton size="sm" variant="ghost" disabled={!available || !state.historyLength} label={t('music.prev')} onClick={() => action('previous')}>
                  <SkipBack size={15} aria-hidden="true" />
                </IconButton>
                <IconButton
                  size="md"
                  variant="primary"
                  disabled={!available}
                  label={state.paused ? t('music.resume') : t('music.pause')}
                  onClick={() => action('pause')}
                >
                  {state.paused ? <Play size={16} fill="currentColor" aria-hidden="true" /> : <Pause size={16} fill="currentColor" aria-hidden="true" />}
                </IconButton>
                <IconButton size="sm" variant="ghost" disabled={!available} label={t('music.skip')} onClick={() => action('skip')}>
                  <SkipForward size={15} aria-hidden="true" />
                </IconButton>
                <IconButton size="sm" variant="ghost" disabled={!available} label={t('music.stop')} onClick={() => action('stop')}>
                  <Square size={13} aria-hidden="true" />
                </IconButton>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <IconButton size="sm" variant="ghost" disabled={!available || state.volume === 0} label={locale === 'en' ? 'Volume down' : 'Bajar volumen'} onClick={() => action('volume', Math.max(0, state.volume - 10))}>
                  {state.volume === 0 ? <VolumeX size={14} aria-hidden="true" /> : <Volume1 size={14} aria-hidden="true" />}
                </IconButton>
                <span className="ph-mono" style={{ fontSize: 11.5, color: 'var(--muted)', minWidth: 36, textAlign: 'center' }}>{state.volume}%</span>
                <IconButton size="sm" variant="ghost" disabled={!available || state.volume >= 200} label={locale === 'en' ? 'Volume up' : 'Subir volumen'} onClick={() => action('volume', Math.min(200, state.volume + 10))}>
                  <Volume2 size={14} aria-hidden="true" />
                </IconButton>
              </div>
            </div>

            {state.queue.length ? (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--muted)' }}>
                  <span>{locale === 'en' ? 'Up next' : 'Siguiente en cola'}</span>
                  <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic} style={{ color: 'var(--accent)', fontWeight: 600 }}>
                    {locale === 'en' ? `View (${state.queueTotal})` : `Ver (${state.queueTotal})`} →
                  </a>
                </div>
                {state.queue.slice(0, 3).map((track, i) => (
                  <div key={`${i}:${track.title}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12.5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                      <span className="ph-mono" style={{ color: 'var(--muted)', marginRight: 8 }}>{i + 1}</span>
                      {track.title}
                    </span>
                    <span className="ph-mono" style={{ fontSize: 11.5, color: 'var(--muted)', flex: 'none' }}>{duration(track.length)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
          <a href={`/panel/?server=${guild.id}&view=library`} onClick={handleOpenLibrary} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)' }}>
            <Library size={13} aria-hidden="true" /> {t('view.library')}
          </a>
          <a href={`/panel/?server=${guild.id}&view=music`} onClick={handleOpenMusic} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent)', fontWeight: 600 }}>
            {t('view.music')} <ArrowUpRight size={13} aria-hidden="true" />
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
  const { locale, t } = useI18n()
  const { state, connection, pending, action } = music
  const elapsed = useElapsed(state)
  if (!state?.active || !state.current) return null

  const available = ['ready', 'live'].includes(connection) && !pending
  const totalLen = state.current.length || 1

  return (
    <aside className="sp-dock" aria-label={locale === 'en' ? 'Persistent music dock' : 'Reproductor persistente'}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {state.current.artworkUrl ? (
          <img
            src={state.current.artworkUrl}
            alt=""
            width={44}
            height={44}
            referrerPolicy="no-referrer"
            style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', flex: 'none', border: '1px solid var(--border-gold)' }}
          />
        ) : (
          <div style={{ width: 44, height: 44, borderRadius: 8, background: 'var(--raised)', display: 'grid', placeItems: 'center', flex: 'none' }}>
            <Disc3 size={20} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          </div>
        )}
        <button
          type="button"
          onClick={() => openMusic('queue')}
          style={{ border: 0, background: 'transparent', padding: 0, textAlign: 'left', color: 'inherit', minWidth: 0, cursor: 'pointer' }}
        >
          <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {state.current.title}
          </strong>
          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {state.current.author} · {guild.name}
          </span>
        </button>
      </div>

      <div className="sp-dock-center" style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconButton size="sm" variant="ghost" disabled={!available || !state.historyLength} label={t('music.prev')} onClick={() => action('previous')}>
            <SkipBack size={15} aria-hidden="true" />
          </IconButton>
          <IconButton size="sm" variant="primary" disabled={!available} label={state.paused ? t('music.resume') : t('music.pause')} onClick={() => action('pause')}>
            {state.paused ? <Play size={15} fill="currentColor" aria-hidden="true" /> : <Pause size={15} fill="currentColor" aria-hidden="true" />}
          </IconButton>
          <IconButton size="sm" variant="ghost" disabled={!available} label={t('music.skip')} onClick={() => action('skip')}>
            <SkipForward size={15} aria-hidden="true" />
          </IconButton>
        </div>
        <div style={{ width: '100%', maxWidth: 420, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ph-mono" style={{ fontSize: 11, color: 'var(--muted)', minWidth: 34, textAlign: 'right' }}>{duration(elapsed)}</span>
          <SliderControl
            label={locale === 'en' ? 'Dock track progress' : 'Progreso de la pista'}
            value={Math.min(elapsed, totalLen)}
            max={totalLen}
            step={5000}
            disabled={!available || !state.current.length || state.current.isStream}
            valueText={`${duration(elapsed)} / ${duration(state.current.length)}`}
            onSeek={nextMs => action('seek', nextMs)}
          />
          <span className="ph-mono" style={{ fontSize: 11, color: 'var(--muted)', minWidth: 34 }}>{duration(state.current.length)}</span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Button size="sm" variant="secondary" onClick={() => openMusic('lyrics')}>
          {locale === 'en' ? 'Lyrics' : 'Letra'}
        </Button>
        <Button size="sm" variant="secondary" onClick={openLibrary}>
          {locale === 'en' ? 'Library' : 'Biblioteca'}
        </Button>
        <Button size="sm" variant="primary" onClick={() => openMusic('queue')}>
          {t('music.expand')}
        </Button>
      </div>
    </aside>
  )
}
