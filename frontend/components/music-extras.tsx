'use client'

import { useEffect, useState } from 'react'
import { FileText, Heart } from 'lucide-react'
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
}: {
  guildId: string
  csrfToken: string
  current: Track | null
  playbackId: string | null
  elapsed: number
  available: boolean
}) {
  const [liked, setLiked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState(false)
  const [lyrics, setLyrics] = useState<Lyrics | null>(null)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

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
          if (!controller.signal.aborted) setNotice('No pude consultar Tus Me gusta.')
        })
    }
    return () => controller.abort()
  }, [current?.uri])

  useEffect(() => {
    setLyrics(null)
    if (!open || !current) return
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
  }, [open, guildId, playbackId, current?.uri, current?.title])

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
      setNotice('No pude confirmar el favorito. Revisa tu biblioteca antes de repetir.')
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

  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`studio-chip-btn ${liked ? 'active' : ''}`}
          disabled={!current?.uri || !available || saving}
          aria-pressed={liked}
          onClick={toggleLike}
        >
          <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
          {liked ? 'En Tus Me gusta' : 'Guardar en Me gusta'}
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
          <h4 id="music-lyrics-title" style={{ margin: 0, fontSize: 14 }}>
            Letra en vivo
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
