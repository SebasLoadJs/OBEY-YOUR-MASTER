'use client'

import { useEffect, useState } from 'react'
import { FileText, Heart, Music } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../lib/api'
import { useI18n } from '../lib/i18n'
import type { Track } from '../lib/player-state'
import { EmptyState } from './ui'

type Lyrics = { status: string; mode?: string; text?: string; lines?: { ms: number; text: string }[]; playbackId?: string | null }
type Liked = { uri?: string; trackId?: string }

export function MusicExtras({
  guildId,
  csrfToken,
  current,
  playbackId,
  elapsed,
  available,
  mode = 'compact',
}: {
  guildId: string
  csrfToken: string
  current: Track | null
  playbackId: string | null
  elapsed: number
  available: boolean
  mode?: 'compact' | 'stage'
}) {
  const { locale, t } = useI18n()
  const [liked, setLiked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(mode === 'stage')
  const [lyrics, setLyrics] = useState<Lyrics | null>(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (mode === 'stage') setOpen(true)
  }, [mode])

  useEffect(() => {
    const controller = new AbortController()
    setLiked(false)
    if (current?.uri) {
      request<{ success: boolean; data: Liked[] }>('/api/music/liked', { signal: controller.signal })
        .then(result => {
          if (!controller.signal.aborted && result.success && Array.isArray(result.data)) {
            setLiked(result.data.some(row => row.uri === current.uri))
          }
        })
        .catch(() => {
          if (!controller.signal.aborted && mode === 'compact') {
            setNotice(locale === 'en' ? 'Could not check liked tracks.' : 'No pude consultar Tus Me gusta.')
          }
        })
    }
    return () => controller.abort()
  }, [current?.uri, mode, locale])

  useEffect(() => {
    setLyrics(null)
    if ((!open && mode !== 'stage') || !current) return
    const controller = new AbortController()
    setLoading(true)
    request<{ success: boolean; data: Lyrics }>(`/api/music/lyrics/${guildId}`, { signal: controller.signal })
      .then(result => {
        if (!controller.signal.aborted) {
          setLyrics(result.success && result.data.playbackId === playbackId ? result.data : { status: 'track_changed' })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLyrics({ status: 'unavailable' })
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [open, mode, guildId, playbackId, current?.uri, current?.title])

  const toggleLike = async () => {
    if (!current?.uri || saving || !available) return
    setSaving(true)
    setNotice('')
    try {
      const result = await request<{ success: boolean; data: { liked: boolean } }>('/api/music/like', {
        csrfToken,
        body: {
          trackId: current.identifier || current.uri,
          title: current.title,
          author: current.author,
          uri: current.uri,
          artwork: current.artworkUrl || undefined,
          length: current.length,
          isStream: current.isStream,
          sourceName: current.sourceName,
          liked: !liked,
        },
      })
      if (!result.success || result.data?.liked !== !liked) throw Error('like_unconfirmed')
      setLiked(result.data.liked)
      const msg = result.data.liked
        ? locale === 'en'
          ? 'Added to Liked.'
          : 'Añadida a Tus Me gusta.'
        : locale === 'en'
          ? 'Removed from Liked.'
          : 'Quitada de Tus Me gusta.'
      setNotice(msg)
      toast.success(msg)
    } catch {
      const errMsg = locale === 'en' ? 'Could not update favorites.' : 'No se pudo guardar en favoritos.'
      setNotice(errMsg)
      toast.error(errMsg)
    } finally {
      setSaving(false)
    }
  }

  const lines =
    lyrics?.status === 'ready' && lyrics.mode === 'synced' && Array.isArray(lyrics.lines)
      ? lyrics.lines.filter(row => Number.isFinite(row.ms) && typeof row.text === 'string')
      : []
  const activeLine = lines.reduce((index, line, position) => (line.ms <= elapsed ? position : index), -1)

  if (mode === 'stage') {
    return (
      <div style={{ display: 'grid', gap: 12, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 120px' }}>
            <Music size={15} aria-hidden="true" style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
              {current ? `${current.title} — ${current.author}` : locale === 'en' ? 'No active track' : 'Sin canción activa'}
            </span>
          </div>
          <button
            type="button"
            className={`studio-chip-btn ${liked ? 'active' : ''}`}
            style={liked ? { borderColor: 'rgba(244,63,94,0.45)', background: 'rgba(244,63,94,0.14)', color: '#fda4af' } : undefined}
            disabled={!current?.uri || !available || saving}
            aria-pressed={liked}
            onClick={toggleLike}
          >
            <Heart size={14} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
            {liked ? t('music.liked') : t('music.like')}
          </button>
        </div>

        {!current ? (
          <EmptyState
            jokerBadge="/brand/badges/obey_badge_music.png"
            title={locale === 'en' ? 'Synced lyrics standby' : 'Letra sincronizada en espera'}
            description={
              locale === 'en'
                ? 'Play any track in voice to follow synced lyrics here.'
                : 'Reproduce una canción en Discord para seguir la letra sincronizada aquí.'
            }
          />
        ) : loading ? (
          <div className="sp-lyrics-stage" style={{ placeItems: 'center', padding: 36 }} role="status">
            <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>{locale === 'en' ? 'Fetching lyrics…' : 'Buscando letra…'}</p>
          </div>
        ) : lyrics?.status === 'ready' ? (
          lines.length ? (
            <div className="sp-lyrics-stage" tabIndex={0}>
              {lines.map((line, index) => (
                <p key={`${line.ms}:${index}`} className={`sp-lyrics-line ${index === activeLine ? 'active' : ''}`}>
                  {line.text || '♪'}
                </p>
              ))}
            </div>
          ) : (
            <div className="sp-lyrics-stage" tabIndex={0}>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 15, lineHeight: 1.75, color: 'var(--text-secondary)' }}>
                {lyrics.text?.slice(0, 30000)}
              </pre>
            </div>
          )
        ) : (
          <div className="sp-lyrics-stage" style={{ placeItems: 'center', textAlign: 'center', padding: 36 }}>
            <p role="status" style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0 }}>
              {lyrics?.status === 'stream'
                ? locale === 'en'
                  ? 'Live streams do not include lyrics.'
                  : 'Las emisiones en directo no disponen de letra.'
                : lyrics?.status === 'missing'
                  ? locale === 'en'
                    ? 'No lyrics found for this track.'
                    : 'No encontramos la letra de esta pista.'
                  : lyrics?.status === 'track_changed'
                    ? locale === 'en'
                      ? 'Track changed. Syncing…'
                      : 'La pista cambió. Espera un momento a que sincronice.'
                    : locale === 'en'
                      ? 'Lyrics unavailable for this track.'
                      : 'Letra no disponible para esta pista.'}
            </p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`studio-chip-btn ${liked ? 'active' : ''}`}
          style={liked ? { borderColor: 'rgba(244,63,94,0.45)', background: 'rgba(244,63,94,0.14)', color: '#fda4af' } : undefined}
          disabled={!current?.uri || !available || saving}
          aria-pressed={liked}
          onClick={toggleLike}
        >
          <Heart size={14} aria-hidden="true" fill={liked ? 'currentColor' : 'none'} />
          {liked ? t('music.liked') : t('music.like')}
        </button>
        <button
          type="button"
          className={`studio-chip-btn ${open ? 'active' : ''}`}
          disabled={!current}
          aria-expanded={open}
          aria-controls="music-lyrics"
          onClick={() => setOpen(value => !value)}
        >
          <FileText size={14} aria-hidden="true" />
          {open ? (locale === 'en' ? 'Hide lyrics' : 'Ocultar letra') : locale === 'en' ? 'Show lyrics' : 'Ver letra'}
        </button>
      </div>

      {notice && (
        <p role="status" style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
          {notice}
        </p>
      )}

      {open && (
        <section id="music-lyrics" aria-labelledby="music-lyrics-title" style={{ display: 'grid', gap: 8 }}>
          <h4 id="music-lyrics-title" style={{ margin: 0, fontSize: 13.5 }}>
            {t('music.lyrics')}
          </h4>
          {loading ? (
            <p role="status" style={{ fontSize: 13, color: 'var(--muted)' }}>
              {locale === 'en' ? 'Fetching lyrics…' : 'Buscando letras…'}
            </p>
          ) : lyrics?.status === 'ready' ? (
            lines.length ? (
              <div className="music-lyrics-lines" tabIndex={0}>
                {lines.map((line, index) => (
                  <p key={`${line.ms}:${index}`} className={index === activeLine ? 'active' : ''}>
                    {line.text}
                  </p>
                ))}
              </div>
            ) : (
              <pre className="music-lyrics-text">{lyrics.text?.slice(0, 30000)}</pre>
            )
          ) : (
            <p role="status" style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
              {lyrics?.status === 'stream'
                ? locale === 'en'
                  ? 'Live streams do not have lyrics.'
                  : 'Las emisiones en directo no tienen letras.'
                : lyrics?.status === 'missing'
                  ? locale === 'en'
                    ? 'No lyrics for this song.'
                    : 'No hay letras para esta canción.'
                  : locale === 'en'
                    ? 'Could not load lyrics.'
                    : 'No pude cargar las letras.'}
            </p>
          )}
        </section>
      )}
    </div>
  )
}
