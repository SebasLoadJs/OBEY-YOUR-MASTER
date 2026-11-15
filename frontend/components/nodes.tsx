'use client'

import { useCallback, useEffect, useState } from 'react'
import { Server, RefreshCw, CheckCircle2, Radio } from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { request } from '../lib/api'
import { cachedRequest, setPanelCache } from '../lib/panel-cache'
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

  const load = useCallback(async (force = false) => {
    setLoading(true)
    try {
      const res = await cachedRequest<NodesResponse>(`nodes:${guild.id}`, `/api/player/${guild.id}/nodes`, { force })
      setData(res)
      if (force) toast.success('Estado de nodos actualizado')
    } catch {
      toast.error('No se pudieron consultar los nodos de audio.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => {
    load(false)
  }, [load])

  const selectNode = async (node: NodeItem) => {
    setSavingId(node.id)
    try {
      const res = await request<NodesResponse>(`/api/player/${guild.id}/nodes`, {
        method: 'POST',
        csrfToken,
        body: { nodeId: node.id },
      })
      setData(res)
      setPanelCache(`nodes:${guild.id}`, res)
      toast.success(`Nodo activo: ${node.name || node.id}`)
    } catch {
      toast.error('No se pudo cambiar el nodo de audio.')
    } finally {
      setSavingId(null)
    }
  }

  const nodes = Array.isArray(data?.nodes) ? data.nodes : []
  const activeId = data?.selectedNodeId || data?.activeNodeId || null

  return (
    <section className="panel-card" aria-labelledby="nodes-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 id="nodes-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Radio size={18} style={{ color: 'var(--signal)' }} />
            Nodos de Audio NyxLink
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Cambia el servidor de audio en caliente para <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={() => load(true)} disabled={loading} style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {loading && !data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 124 }} />
          ))}
        </div>
      ) : nodes.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>No hay nodos disponibles en este momento.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {nodes.map(node => {
            const isSelected = node.active || node.id === activeId
            const online = node.connected ?? node.state === 1
            return (
              <motion.article
                key={node.id}
                whileHover={{ y: -2 }}
                style={{
                  padding: 16,
                  borderRadius: 10,
                  background: isSelected ? 'rgba(225,29,72,0.08)' : 'var(--raised)',
                  border: `1px solid ${isSelected ? 'rgba(225,29,72,0.42)' : 'var(--border)'}`,
                  display: 'grid',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                    <Server size={16} style={{ color: online ? 'var(--success)' : 'var(--muted)' }} />
                    {node.name || node.id}
                  </span>
                  <span
                    className="obey-pill"
                    style={{
                      padding: '2px 8px',
                      fontSize: 11.5,
                      color: online ? 'var(--success)' : 'var(--warning)',
                      borderColor: online ? 'rgba(52,211,153,0.35)' : 'rgba(245,158,11,0.3)',
                    }}
                  >
                    <span className={online ? 'obey-dot-live' : 'obey-dot-warn'} />
                    {online ? 'En línea' : 'Desconectado'}
                  </span>
                </div>

                <div className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <span>Streams: {node.players ?? 0}</span>
                  {typeof node.ping === 'number' ? <span>Ping: {node.ping} ms</span> : null}
                </div>

                <button
                  type="button"
                  className={isSelected ? 'primary' : 'secondary'}
                  disabled={savingId !== null || isSelected || !online}
                  onClick={() => selectNode(node)}
                  style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  {isSelected ? (
                    <>
                      <CheckCircle2 size={14} /> Activo ahora
                    </>
                  ) : savingId === node.id ? (
                    'Cambiando…'
                  ) : (
                    'Usar este nodo'
                  )}
                </button>
              </motion.article>
            )
          })}
        </div>
      )}
    </section>
  )
}
