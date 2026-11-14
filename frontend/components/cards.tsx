'use client'
import { useCallback, useEffect, useState } from 'react'
import { Image as ImageIcon, RefreshCw } from 'lucide-react'
import { request } from '../lib/api'
import type { Guild } from '../lib/player-state'

type CardAsset = {
  id: string
  name?: string
  kind?: string
  createdAt?: string
}

type CardsResponse = {
  assets?: CardAsset[]
  items?: CardAsset[]
  selected?: Record<string, string | null>
}

export function CardsPanel({ guild }: { guild: Guild }) {
  const [data, setData] = useState<CardsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await request<CardsResponse>(`/api/cards/${guild.id}`)
      setData(res)
    } catch {
      setError('No se pudieron cargar las tarjetas del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => { load() }, [load])

  const items = Array.isArray(data?.assets) ? data.assets : Array.isArray(data?.items) ? data.items : []

  return (
    <section className="panel-card" aria-labelledby="cards-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 id="cards-title" style={{ margin: 0 }}>Tarjetas y Fondos</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Fondos personalizados de bienvenida, rango y música en <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {error && <p role="alert" style={{ color: 'var(--danger, #f23f43)', fontSize: 14 }}>{error}</p>}

      {loading && !data ? (
        <p style={{ color: 'var(--muted)' }}>Cargando galería de tarjetas...</p>
      ) : items.length === 0 ? (
        <div style={{ padding: 24, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)', textAlign: 'center', color: 'var(--muted)' }}>
          <ImageIcon size={28} style={{ marginBottom: 8 }} />
          <p style={{ margin: 0 }}>Aún no hay fondos personalizados subidos en este servidor.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {items.map(item => (
            <article key={item.id} style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <img
                src={`/api/cards/${guild.id}/assets/${encodeURIComponent(item.id)}`}
                alt={item.name || 'Fondo de tarjeta'}
                style={{ width: '100%', height: 128, objectFit: 'cover', display: 'block' }}
              />
              <div style={{ padding: '10px 12px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <strong>{item.name || item.id}</strong>
                {item.kind && <span style={{ color: 'var(--muted)' }}>{item.kind}</span>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
