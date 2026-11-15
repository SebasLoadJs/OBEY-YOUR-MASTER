'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Eye, Image as ImageIcon, RefreshCw, Trash2, Upload } from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api'
import { cachedRequest, setPanelCache } from '../lib/panel-cache'
import type { Guild } from '../lib/player-state'

type CardAsset = {
  id: string
  name?: string
  width?: number
  height?: number
  bytes?: number
  createdAt?: string
}

type SlotKey = 'welcome' | 'welcomeDm' | 'leave' | 'leaveDm'

type CardsResponse = {
  revision: string
  limit?: number
  assets?: CardAsset[]
  selections?: Record<SlotKey, string | null>
}

const SLOTS: Array<{ id: SlotKey; label: string; hint: string }> = [
  { id: 'welcome', label: 'Bienvenida pública', hint: 'Tarjeta en canal de bienvenida' },
  { id: 'welcomeDm', label: 'Bienvenida DM', hint: 'Mensaje privado al entrar' },
  { id: 'leave', label: 'Despedida pública', hint: 'Tarjeta en canal de salidas' },
  { id: 'leaveDm', label: 'Despedida DM', hint: 'Mensaje privado al salir' },
]

export function CardsPanel({ guild, csrfToken }: { guild: Guild; csrfToken: string }) {
  const [data, setData] = useState<CardsResponse | null>(null)
  const [slot, setSlot] = useState<SlotKey>('welcome')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ image: string | null; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    try {
      const res = await cachedRequest<CardsResponse>(`cards:${guild.id}`, `/api/cards/${guild.id}`, { force, maxAgeMs: 45000 })
      setData(res)
      if (force) toast.success('Galería de tarjetas actualizada')
    } catch {
      toast.error('No se pudieron cargar las tarjetas del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => {
    load(false)
  }, [load])

  const uploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !data?.revision || busy) return
    setBusy(true)
    try {
      const bytes = await file.arrayBuffer()
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Fondo'
      const res = await fetch(
        `/api/cards/${guild.id}/assets?name=${encodeURIComponent(cleanName)}&revision=${encodeURIComponent(data.revision)}`,
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/octet-stream',
            'X-CSRF-Token': csrfToken,
          },
          body: bytes,
        }
      )
      const json = await res.json().catch(() => null)
      if (!res.ok || !json) {
        if (json?.error === 'asset_conflict') await load(false)
        toast.error(
          json?.error === 'asset_limit'
            ? `Límite alcanzado (${data.limit || 3} fondos máximo). Elimina uno antes.`
            : 'Imagen no válida o demasiado pesada (PNG/JPG/WEBP).'
        )
        return
      }
      setData(json)
      toast.success(`Fondo "${cleanName}" subido y normalizado`)
    } catch {
      toast.error('Error al subir el fondo.')
    } finally {
      setBusy(false)
    }
  }

  const selectAsset = async (assetId: string | null) => {
    if (!data?.revision || busy) return
    setBusy(true)
    try {
      const updated = await request<CardsResponse>(`/api/cards/${guild.id}/selection`, {
        method: 'PUT',
        csrfToken,
        body: { slot, assetId, revision: data.revision },
      })
      setData(updated)
      toast.success(`Fondo aplicado a "${SLOTS.find(s => s.id === slot)?.label}"`)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'asset_conflict') await load(false)
      toast.error('No se pudo actualizar la selección.')
    } finally {
      setBusy(false)
    }
  }

  const removeAsset = async (id: string) => {
    if (!data?.revision || busy) return
    setBusy(true)
    try {
      const updated = await request<CardsResponse>(`/api/cards/${guild.id}/assets/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        csrfToken,
        body: { revision: data.revision },
      })
      setData(updated)
      toast.success('Fondo eliminado de la galería')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'asset_conflict') await load(false)
      toast.error(error instanceof ApiError && error.code === 'asset_in_use' ? 'Ese fondo está activo en un slot; desactívalo primero.' : 'No se pudo eliminar el fondo.')
    } finally {
      setBusy(false)
    }
  }

  const renderPreview = async (assetId: string | null) => {
    if (busy) return
    setBusy(true)
    try {
      const res = await request<{ image: string | null; text: string }>(`/api/cards/${guild.id}/preview`, {
        method: 'POST',
        csrfToken,
        body: { slot, assetId, name: 'Nuevo Miembro' },
      })
      setPreview({ image: res.image ? `data:image/png;base64,${res.image}` : null, text: res.text })
      toast.success('Vista previa Canvas generada')
    } catch {
      toast.error('No se pudo renderizar la vista previa Canvas.')
    } finally {
      setBusy(false)
    }
  }

  const items = Array.isArray(data?.assets) ? data.assets : []
  const currentSelected = data?.selections?.[slot] ?? 'legacy'

  return (
    <section className="panel-card" aria-labelledby="cards-title" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="cards-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ImageIcon size={18} style={{ color: 'var(--signal)' }} />
            Estudio de Tarjetas Canvas
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Sube fondos ({items.length}/{data?.limit || 3}), asígnalos por evento y previsualiza el render en directo.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={uploadFile} />
          <button
            type="button"
            className="primary"
            style={{ minHeight: 38, padding: '6px 14px', fontSize: 13 }}
            disabled={busy || items.length >= (data?.limit || 3)}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} style={{ marginRight: 6 }} />
            {busy ? 'Procesando...' : 'Subir fondo'}
          </button>
          <button type="button" className="secondary" onClick={() => load(true)} disabled={loading || busy} style={{ minHeight: 38 }}>
            <RefreshCw size={14} style={{ marginRight: 6 }} /> Actualizar
          </button>
        </div>
      </div>

      {/* Slot selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        {SLOTS.map(item => {
          const active = slot === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSlot(item.id)}
              style={{
                textAlign: 'left',
                padding: '10px 14px',
                borderRadius: 12,
                background: active ? 'rgba(37,99,235,0.16)' : 'var(--surface)',
                border: `1px solid ${active ? 'var(--border-cobalt)' : 'var(--border)'}`,
                color: 'var(--text)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.label}</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{item.hint}</div>
            </button>
          )
        })}
      </div>

      {/* Default/Off controls + preview trigger */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className={currentSelected === 'legacy' ? 'primary' : 'secondary'}
          style={{ minHeight: 36, fontSize: 12.5, padding: '5px 12px' }}
          disabled={busy}
          onClick={() => selectAsset('legacy')}
        >
          Tema clásico OBEY
        </button>
        <button
          type="button"
          className={currentSelected === null ? 'primary' : 'secondary'}
          style={{ minHeight: 36, fontSize: 12.5, padding: '5px 12px' }}
          disabled={busy}
          onClick={() => selectAsset(null)}
        >
          Sin imagen de fondo
        </button>
        <button
          type="button"
          className="secondary"
          style={{ minHeight: 36, fontSize: 12.5, padding: '5px 12px' }}
          disabled={busy}
          onClick={() => renderPreview(currentSelected)}
        >
          <Eye size={13} style={{ marginRight: 6 }} />
          Previsualizar slot actual
        </button>
      </div>

      {preview ? (
        <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border-strong)', display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14 }}>Render Canvas en tiempo real</strong>
            <button type="button" className="text-button" style={{ minHeight: 'auto', padding: 4 }} onClick={() => setPreview(null)}>
              Cerrar vista previa
            </button>
          </div>
          {preview.image ? <img src={preview.image} alt="Vista previa Canvas" style={{ borderRadius: 12, maxWidth: '100%' }} /> : null}
          {preview.text ? <p style={{ fontSize: 13, color: 'var(--muted)' }}>{preview.text}</p> : null}
        </div>
      ) : null}

      {loading && !data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 180 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div style={{ padding: 28, borderRadius: 14, background: 'var(--surface)', border: '1px dashed var(--border-strong)', textAlign: 'center', color: 'var(--muted)' }}>
          <ImageIcon size={28} style={{ margin: '0 auto 10px', opacity: 0.7 }} />
          <p style={{ margin: 0 }}>Aún no hay fondos propios subidos. Usa “Subir fondo” para personalizar tus tarjetas.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
          {items.map(item => {
            const isSelected = currentSelected === item.id
            return (
              <motion.article
                key={item.id}
                whileHover={{ y: -2 }}
                style={{
                  borderRadius: 14,
                  overflow: 'hidden',
                  background: 'var(--surface)',
                  border: `1px solid ${isSelected ? 'var(--border-cobalt)' : 'var(--border)'}`,
                  display: 'grid',
                }}
              >
                <img
                  src={`/api/cards/${guild.id}/assets/${encodeURIComponent(item.id)}`}
                  alt={item.name || 'Fondo de tarjeta'}
                  style={{ width: '100%', height: 136, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: 12, display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name || 'Fondo'}
                    </strong>
                    {item.width && item.height ? (
                      <span className="obey-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {item.width}×{item.height}
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={isSelected ? 'primary' : 'secondary'}
                      style={{ flex: 1, minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                      disabled={busy || isSelected}
                      onClick={() => selectAsset(item.id)}
                    >
                      {isSelected ? <><CheckCircle2 size={13} style={{ marginRight: 4 }} /> Activo</> : 'Usar fondo'}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      title="Previsualizar"
                      aria-label={`Previsualizar fondo ${item.name || item.id}`}
                      style={{ minHeight: 34, padding: '4px 10px' }}
                      disabled={busy}
                      onClick={() => renderPreview(item.id)}
                    >
                      <Eye size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      title="Eliminar"
                      aria-label={`Eliminar fondo ${item.name || item.id}`}
                      style={{ minHeight: 34, padding: '4px 10px', color: 'var(--crimson)' }}
                      disabled={busy}
                      onClick={() => removeAsset(item.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}
    </section>
  )
}
