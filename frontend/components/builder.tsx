'use client'
import { useCallback, useEffect, useState } from 'react'
import { Blocks, RefreshCw, Layers } from 'lucide-react'
import { request } from '../lib/api'
import type { Guild } from '../lib/player-state'

type BuilderState = {
  blueprint?: {
    roles?: unknown[]
    categories?: unknown[]
    channels?: unknown[]
  }
  draft?: { id?: string; updatedAt?: string } | null
}

type TemplateItem = {
  id: string
  name?: string
  description?: string
}

export function BuilderPanel({ guild }: { guild: Guild }) {
  const [state, setState] = useState<BuilderState | null>(null)
  const [templates, setTemplates] = useState<TemplateItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const [builderRes, tplRes] = await Promise.all([
        request<BuilderState>(`/api/builder/${guild.id}`),
        request<{ templates?: TemplateItem[] }>(`/api/builder/${guild.id}/templates`).catch(() => ({ templates: [] })),
      ])
      setState(builderRes)
      setTemplates(Array.isArray(tplRes.templates) ? tplRes.templates : [])
    } catch {
      setError('No se pudo cargar el estado de Builder para este servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => { load() }, [load])

  const bp = state?.blueprint
  const rolesCount = Array.isArray(bp?.roles) ? bp.roles.length : 0
  const categoriesCount = Array.isArray(bp?.categories) ? bp.categories.length : 0
  const channelsCount = Array.isArray(bp?.channels) ? bp.channels.length : 0

  return (
    <section className="panel-card" aria-labelledby="builder-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 id="builder-title" style={{ margin: 0 }}>Builder del Servidor</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Estructura actual, borradores y plantillas de <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {error && <p role="alert" style={{ color: 'var(--danger, #f23f43)', fontSize: 14 }}>{error}</p>}

      {loading && !state ? (
        <p style={{ color: 'var(--muted)' }}>Cargando estructura del servidor...</p>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Roles</span>
              <strong style={{ display: 'block', fontSize: 22, marginTop: 4 }}>{rolesCount}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Categorías</span>
              <strong style={{ display: 'block', fontSize: 22, marginTop: 4 }}>{categoriesCount}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Canales</span>
              <strong style={{ display: 'block', fontSize: 22, marginTop: 4 }}>{channelsCount}</strong>
            </div>
          </div>

          <div style={{ padding: 16, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Layers size={16} /> Plantillas guardadas ({templates.length})
            </h3>
            {templates.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                No hay plantillas guardadas todavía. Puedes crear o importar una desde `/builder` en Discord o vía API.
              </p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                {templates.map(tpl => (
                  <li key={tpl.id} style={{ fontSize: 14 }}>
                    <Blocks size={13} style={{ display: 'inline', marginRight: 6 }} />
                    <strong>{tpl.name || tpl.id}</strong>
                    {tpl.description ? ` — ${tpl.description}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
