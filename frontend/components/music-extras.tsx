'use client'

import { useEffect, useState } from 'react'
import { FileText, Heart, Music } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../lib/api'
import type { Track } from '../lib/player-state'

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
          if (!controller.signal.aborted && mode === 'compact') setNotice('No pude consultar Tus Me gusta.')
        })
    }
    return () => controller.abort()
  }, [current?.uri, mode])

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
      const msg = result.data.liked ? 'Añadida a Tus Me gusta.' : 'Quitada de Tus Me gusta.'
      setNotice(msg)
      toast.success(msg)
    } catch {
      setNotice('No se pudo guardar en favoritos.')
      toast.error('No se pudo guardar en favoritos.')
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
      <div style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Music size={15} style={{ color: 'var(--signal)' }} />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>
              {current ? `${current.title} — ${current.author}` : 'Sin canción activa'}
            </span>
          </div>
          <button
            type="button"
            className={`studio-chip-btn ${liked ? 'active' : ''}`}
            disabled={!current?.uri || !available || saving}
            aria-pressed={liked}
            onClick={toggleLike}
          >
            <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
            {liked ? 'En Me gusta' : 'Guardar en Me gusta'}
          </button>
        </div>

        {!current ? (
          <div className="sp-lyrics-stage" style={{ placeItems: 'center', textAlign: 'center', padding: 48 }}>
            <p style={{ color: 'var(--muted)', fontSize: 14 }}>Reproduce una canción para seguir la letra sincronizada aquí.</p>
          </div>
        ) : loading ? (
          <div className="sp-lyrics-stage" style={{ placeItems: 'center', padding: 48 }} role="status">
            <p style={{ color: 'var(--muted)', fontSize: 14 }}>Buscando letra…</p>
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
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 16, lineHeight: 1.75, color: 'var(--text-secondary)' }}>
                {lyrics.text?.slice(0, 30000)}
              </pre>
            </div>
          )
        ) : (
          <div className="sp-lyrics-stage" style={{ placeItems: 'center', textAlign: 'center', padding: 48 }}>
            <p role="status" style={{ fontSize: 14, color: 'var(--muted)', margin: 0 }}>
              {lyrics?.status === 'stream'
                ? 'Las emisiones en directo no disponen de letra.'
                : lyrics?.status === 'missing'
                  ? 'No encontramos la letra de esta pista.'
                  : lyrics?.status === 'track_changed'
                    ? 'La pista cambió. Espera un momento a que sincronice.'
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
          disabled={!current?.uri || !available || saving}
          aria-pressed={liked}
          onClick={toggleLike}
        >
          <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
          {liked ? 'En Me gusta' : 'Guardar en Me gusta'}
        </button>
        <button
          type="button"
          className={`studio-chip-btn ${open ? 'active' : ''}`}
          disabled={!current}
          aria-expanded={open}
          aria-controls="music-lyrics"
          onClick={() => setOpen(value => !value)}
        >
          <FileText size={14} />
          {open ? 'Ocultar letra' : 'Ver letra'}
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
            Letra
          </h4>
          {loading ? (
            <p role="status" style={{ fontSize: 13, color: 'var(--muted)' }}>
              Buscando letras…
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
                ? 'Las emisiones en directo no tienen letras.'
                : lyrics?.status === 'missing'
                  ? 'No hay letras para esta canción.'
                  : lyrics?.status === 'track_changed'
                    ? 'La canción cambió. Cierra y vuelve a abrir las letras.'
                    : 'No pude cargar las letras.'}
            </p>
          )}
        </section>
      )}
    </div>
  )
}
