'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Radio, RefreshCw, Server } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { cachedRequest, setPanelCache } from '../lib/panel-cache'
import type { Guild } from '../lib/player-state'
import { Button, EmptyState, ErrorBanner, Skeleton, StatusBadge } from './ui'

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
  const { locale, t } = useI18n()
  const [data, setData] = useState<NodesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = useCallback(
    async (force = false) => {
      setLoading(true)
      setError(false)
      try {
        const res = await cachedRequest<NodesResponse>(`nodes:${guild.id}`, `/api/player/${guild.id}/nodes`, { force })
        setData(res)
        if (force) toast.success(locale === 'en' ? 'Node status refreshed' : 'Estado de nodos actualizado')
      } catch {
        setError(true)
        toast.error(locale === 'en' ? 'Failed to fetch audio nodes.' : 'No se pudieron consultar los nodos de audio.')
      } finally {
        setLoading(false)
      }
    },
    [guild.id, locale]
  )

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
      toast.success(`${locale === 'en' ? 'Active node' : 'Nodo activo'}: ${node.name || node.id}`)
    } catch {
      toast.error(locale === 'en' ? 'Could not switch audio node.' : 'No se pudo cambiar el nodo de audio.')
    } finally {
      setSavingId(null)
    }
  }

  const nodes = Array.isArray(data?.nodes) ? data.nodes : []
  const activeId = data?.selectedNodeId || data?.activeNodeId || null

  return (
    <section className="panel-card" aria-labelledby="nodes-title" style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="nodes-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Radio size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            {t('view.nodes')}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            {locale === 'en' ? (
              <>Switch live audio processing node for <strong>{guild.name}</strong>.</>
            ) : (
              <>Cambia el servidor de audio en caliente para <strong>{guild.name}</strong>.</>
            )}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => load(true)} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" /> {t('state.refresh')}
        </Button>
      </div>

      {error ? (
        <ErrorBanner
          message={locale === 'en' ? 'Could not load cluster telemetry.' : 'No se pudieron consultar los nodos NyxLink.'}
          onRetry={() => load(true)}
          retryLabel={t('state.retry')}
        />
      ) : null}

      {loading && !data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[1, 2, 3].map(i => (
            <Skeleton key={i} height={124} radius={10} />
          ))}
        </div>
      ) : nodes.length === 0 ? (
        <EmptyState
          jokerBadge="/brand/badges/obey_badge_music.png"
          title={locale === 'en' ? 'No NyxLink nodes available' : 'Sin nodos disponibles'}
          description={locale === 'en' ? 'Check /status/ for cluster readiness.' : 'Revisa /status/ o vuelve a consultar en unos segundos.'}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {nodes.map(node => {
            const isSelected = node.active || node.id === activeId
            const online = node.connected ?? node.state === 1
            return (
              <article
                key={node.id}
                style={{
                  padding: 16,
                  borderRadius: 12,
                  background: isSelected ? 'rgba(37,99,235,0.12)' : 'var(--raised)',
                  border: `1px solid ${isSelected ? 'var(--border-cobalt)' : 'var(--border)'}`,
                  display: 'grid',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 15 }}>
                    <Server size={16} aria-hidden="true" style={{ color: online ? 'var(--success)' : 'var(--muted)' }} />
                    {node.name || node.id}
                  </span>
                  <StatusBadge tone={online ? 'live' : 'gold'} dot>
                    {online ? (locale === 'en' ? 'Online' : 'En línea') : locale === 'en' ? 'Offline' : 'Desconectado'}
                  </StatusBadge>
                </div>

                <div className="ph-mono" style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <span>Streams: {node.players ?? 0}</span>
                  {typeof node.ping === 'number' ? <span>Ping: {node.ping} ms</span> : null}
                </div>

                <Button
                  size="sm"
                  variant={isSelected ? 'primary' : 'secondary'}
                  disabled={savingId !== null || isSelected || !online}
                  onClick={() => selectNode(node)}
                >
                  {isSelected ? (
                    <>
                      <CheckCircle2 size={14} aria-hidden="true" /> {locale === 'en' ? 'Active node' : 'Activo ahora'}
                    </>
                  ) : savingId === node.id ? (
                    locale === 'en' ? 'Switching…' : 'Cambiando…'
                  ) : locale === 'en' ? (
                    'Use this node'
                  ) : (
                    'Usar este nodo'
                  )}
                </Button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
