'use client'
import { useCallback, useEffect, useState } from 'react'
import { Server, RefreshCw, CheckCircle2 } from 'lucide-react'
import { request } from '../lib/api'
import type { Guild } from '../lib/player-state'

type NodeItem = {
  id: string
  name?: string
  state?: number
  connected?: boolean
  active?: boolean
  players?: number
  ping?: number | null
}

type NodesResponse = {
  activeNodeId?: string | null
  selectedNodeId?: string | null
  nodes?: NodeItem[]
}

export function NodesPanel({ guild, csrfToken }: { guild: Guild; csrfToken: string }) {
  const [data, setData] = useState<NodesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await request<NodesResponse>(`/api/player/${guild.id}/nodes`)
      setData(res)
    } catch {
      setError('No se pudieron consultar los nodos de audio.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => { load() }, [load])

  const selectNode = async (nodeId: string) => {
    setSavingId(nodeId); setError(null); setStatus(null)
    try {
      const res = await request<NodesResponse>(`/api/player/${guild.id}/nodes`, {
        method: 'POST',
        csrfToken,
        body: { nodeId },
      })
      setData(res)
      setStatus(`Nodo activo cambiado a ${nodeId}.`)
    } catch {
      setError('No se pudo cambiar el nodo de audio.')
    } finally {
      setSavingId(null)
    }
  }

  const nodes = Array.isArray(data?.nodes) ? data.nodes : []
  const activeId = data?.selectedNodeId || data?.activeNodeId || null

  return (
    <section className="panel-card" aria-labelledby="nodes-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 id="nodes-title" style={{ margin: 0 }}>Nodos de Audio</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Selecciona el servidor de audio dedicado para <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {error && <p role="alert" style={{ color: 'var(--danger, #f23f43)', fontSize: 14 }}>{error}</p>}
      {status && <p role="status" style={{ color: 'var(--accent)', fontSize: 14 }}>{status}</p>}

      {loading && !data ? (
        <p style={{ color: 'var(--muted)' }}>Cargando nodos...</p>
      ) : nodes.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>No hay nodos disponibles en este momento.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {nodes.map(node => {
            const isSelected = node.active || node.id === activeId
            const online = node.connected ?? node.state === 1
            return (
              <article key={node.id} style={{ padding: 16, borderRadius: 12, background: 'var(--raised)', border: `1px solid ${isSelected ? 'var(--action)' : 'var(--border)'}`, display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <Server size={16} /> {node.name || node.id}
                  </span>
                  <span style={{ fontSize: 12, color: online ? '#23a55a' : 'var(--muted)' }}>
                    {online ? 'En línea' : 'Desconectado'}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)', display: 'flex', gap: 12 }}>
                  {typeof node.players === 'number' && <span>Reproductores: {node.players}</span>}
                  {typeof node.ping === 'number' && <span>Ping: {node.ping} ms</span>}
                </div>
                <button
                  type="button"
                  className={isSelected ? 'secondary' : 'primary'}
                  disabled={isSelected || !online || savingId === node.id}
                  onClick={() => selectNode(node.id)}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  {isSelected ? <><CheckCircle2 size={14} /> Activo</> : savingId === node.id ? 'Cambiando...' : 'Usar este nodo'}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
