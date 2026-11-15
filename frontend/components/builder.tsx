'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Blocks, BookmarkPlus, FolderTree, Hash, History, Layers, RefreshCw, Shield, Trash2, Volume2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { request } from '../lib/api'
import { cachedRequest, invalidatePanelCache } from '../lib/panel-cache'
import type { Guild } from '../lib/player-state'

type BlueprintRole = { id?: string; name?: string; color?: number | string; managed?: boolean; position?: number }
type BlueprintChannel = { id?: string; name?: string; type?: number; parentId?: string | null; position?: number }

type ValidBlueprint = {
  schemaVersion: number
  baseRevision: string
  channels: BlueprintChannel[]
  roles: BlueprintRole[]
}

type BuilderState = {
  snapshot?: {
    revision?: string
    name?: string
    capturedAt?: string
    roles?: BlueprintRole[]
    channels?: BlueprintChannel[]
  }
  draft?: { id?: string; updatedAt?: string; blueprint?: ValidBlueprint } | null
  storageAvailable?: boolean
}

type TemplateItem = {
  id: string
  name?: string
  description?: string
  createdAt?: string
}

type RestorePoint = {
  id: string
  createdAt?: string
  summary?: string
  origin?: string
  channelCount?: number
  roleCount?: number
}

function formatRoleHex(color?: number | string): string {
  if (typeof color === 'string' && color.startsWith('#')) return color
  if (typeof color === 'number' && color > 0) return `#${color.toString(16).padStart(6, '0')}`
  return '#8b92a5'
}

export function BuilderPanel({ guild, csrfToken }: { guild: Guild; csrfToken: string }) {
  const [state, setState] = useState<BuilderState | null>(null)
  const [templates, setTemplates] = useState<TemplateItem[]>([])
  const [restorePoints, setRestorePoints] = useState<RestorePoint[]>([])
  const [templateName, setTemplateName] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    try {
      const [builderRes, tplRes, rpRes] = await Promise.all([
        cachedRequest<BuilderState>(`builder:${guild.id}`, `/api/builder/${guild.id}`, { force, maxAgeMs: 45000 }),
        cachedRequest<{ templates?: TemplateItem[] }>(`builder-tpl:${guild.id}`, `/api/builder/${guild.id}/templates`, { force, maxAgeMs: 45000 }).catch(() => ({ templates: [] })),
        cachedRequest<{ points?: RestorePoint[] }>(`builder-rp:${guild.id}`, `/api/builder/${guild.id}/restore-points`, { force, maxAgeMs: 45000 }).catch(() => ({ points: [] })),
      ])
      setState(builderRes)
      setTemplates(Array.isArray(tplRes.templates) ? tplRes.templates : [])
      setRestorePoints(Array.isArray(rpRes.points) ? rpRes.points : [])
      if (force) toast.success('Arquitectura de Builder sincronizada')
    } catch {
      toast.error('No se pudo cargar el snapshot actual de Builder.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => {
    load(false)
  }, [load])

  const activeSource = state?.draft?.blueprint || state?.snapshot
  const roles = useMemo(
    () => (Array.isArray(activeSource?.roles) ? activeSource.roles.filter(r => r.name && r.name !== '@everyone') : []),
    [activeSource]
  )
  const allChannels = useMemo(() => (Array.isArray(activeSource?.channels) ? activeSource.channels : []), [activeSource])
  const categories = useMemo(() => allChannels.filter(c => c.type === 4), [allChannels])
  const channels = useMemo(() => allChannels.filter(c => c.type !== 4), [allChannels])

  const groupedTree = useMemo(() => {
    const byParent = new Map<string, BlueprintChannel[]>()
    const orphans: BlueprintChannel[] = []
    for (const ch of channels) {
      if (ch.parentId && categories.some(cat => cat.id === ch.parentId)) {
        const list = byParent.get(ch.parentId) || []
        list.push(ch)
        byParent.set(ch.parentId, list)
      } else {
        orphans.push(ch)
      }
    }
    return { orphans, byParent }
  }, [categories, channels])

  const captureBlueprintPayload = (): ValidBlueprint | null => {
    if (state?.draft?.blueprint) return state.draft.blueprint
    if (!state?.snapshot?.revision || !Array.isArray(state.snapshot.channels) || !Array.isArray(state.snapshot.roles)) return null
    return {
      schemaVersion: 1,
      baseRevision: state.snapshot.revision,
      channels: state.snapshot.channels,
      roles: state.snapshot.roles,
    }
  }

  const captureTemplate = async () => {
    const blueprint = captureBlueprintPayload()
    if (!blueprint || busy) return
    const name = templateName.trim() || `${guild.name} Snapshot`
    setBusy(true)
    try {
      const res = await request<{ template?: TemplateItem }>(`/api/builder/${guild.id}/templates`, {
        method: 'POST',
        csrfToken,
        body: {
          blueprint,
          name,
          description: `Captura instantánea desde el panel de ${guild.name}`,
        },
      })
      if (res.template) setTemplates(prev => [res.template!, ...prev])
      invalidatePanelCache(`builder-tpl:${guild.id}`)
      setTemplateName('')
      toast.success(`Plantilla "${name}" guardada`)
    } catch {
      toast.error('No se pudo guardar la plantilla.')
    } finally {
      setBusy(false)
    }
  }

  const removeTemplate = async (templateId: string) => {
    if (busy) return
    setBusy(true)
    try {
      await request(`/api/builder/${guild.id}/templates/${encodeURIComponent(templateId)}/delete`, {
        method: 'POST',
        csrfToken,
        body: {},
      })
      setTemplates(prev => prev.filter(t => t.id !== templateId))
      invalidatePanelCache(`builder-tpl:${guild.id}`)
      toast.success('Plantilla eliminada')
    } catch {
      toast.error('No se pudo eliminar la plantilla.')
    } finally {
      setBusy(false)
    }
  }

  const canCapture = Boolean(captureBlueprintPayload())

  return (
    <section className="panel-card" aria-labelledby="builder-title" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="builder-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Blocks size={18} style={{ color: 'var(--signal)' }} />
            Server Builder & Plantillas
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Inspecciona la estructura real de <strong>{guild.name}</strong> y guarda snapshots como plantillas reutilizables.
          </p>
        </div>
        <button type="button" className="secondary" onClick={() => load(true)} disabled={loading || busy} style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {loading && !state ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 92 }} />
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Shield size={13} style={{ color: 'var(--signal)' }} /> Roles
              </span>
              <strong style={{ display: 'block', fontSize: 24, marginTop: 4 }}>{roles.length}</strong>
            </div>
            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Layers size={13} style={{ color: 'var(--accent)' }} /> Categorías
              </span>
              <strong style={{ display: 'block', fontSize: 24, marginTop: 4 }}>{categories.length}</strong>
            </div>
            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <FolderTree size={13} style={{ color: 'var(--success)' }} /> Canales
              </span>
              <strong style={{ display: 'block', fontSize: 24, marginTop: 4 }}>{channels.length}</strong>
            </div>
          </div>

          <div style={{ padding: 18, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15.5, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <BookmarkPlus size={16} style={{ color: 'var(--accent)' }} />
                Capturar estructura actual como plantilla
              </h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="obey-field-input"
                  style={{ width: 230 }}
                  placeholder="Nombre de la plantilla..."
                  value={templateName}
                  onChange={e => setTemplateName(e.target.value)}
                />
                <button type="button" className="primary" style={{ minHeight: 40 }} disabled={busy || !canCapture} onClick={captureTemplate}>
                  {busy ? 'Guardando...' : 'Guardar plantilla'}
                </button>
              </div>
            </div>

            {templates.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>
                Aún no tienes plantillas guardadas. Crea una arriba para conservar la estructura de este servidor.
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                {templates.map(tpl => (
                  <motion.div
                    key={tpl.id}
                    whileHover={{ y: -2 }}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'var(--raised)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {tpl.name || tpl.id}
                      </strong>
                      {tpl.description ? <span style={{ fontSize: 12, color: 'var(--muted)' }}>{tpl.description}</span> : null}
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      title="Eliminar plantilla"
                      aria-label={`Eliminar plantilla ${tpl.name || tpl.id}`}
                      style={{ minHeight: 34, padding: '4px 10px', color: 'var(--crimson)', flex: 'none' }}
                      disabled={busy}
                      onClick={() => removeTemplate(tpl.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <div className="studio-split-grid">
            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <FolderTree size={15} style={{ color: 'var(--accent)' }} />
                Mapa de categorías y canales ({channels.length})
              </h3>
              <div className="studio-tree" style={{ maxHeight: 280, overflowY: 'auto' }}>
                {groupedTree.orphans.length > 0 ? (
                  <div className="studio-tree-group">
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--muted)' }}>CANALES SUPERIORES</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {groupedTree.orphans.map((ch, idx) => (
                        <span key={ch.id || idx} className="obey-mono" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 7, background: 'var(--raised)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          {ch.type === 2 ? <Volume2 size={11} style={{ color: 'var(--text-secondary)' }} /> : <Hash size={11} style={{ color: 'var(--muted)' }} />}
                          {ch.name || 'canal'}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {categories.slice(0, 14).map((cat, idx) => {
                  const children = (cat.id ? groupedTree.byParent.get(cat.id) : null) || []
                  return (
                    <div key={cat.id || idx} className="studio-tree-group">
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Layers size={12} style={{ color: 'var(--accent)' }} />
                        {cat.name || 'Categoría'} ({children.length})
                      </span>
                      {children.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {children.map((ch, cIdx) => (
                            <span key={ch.id || cIdx} className="obey-mono" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 7, background: 'var(--raised)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              {ch.type === 2 ? <Volume2 size={11} style={{ color: 'var(--text-secondary)' }} /> : <Hash size={11} style={{ color: 'var(--muted)' }} />}
                              {ch.name || 'canal'}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Shield size={15} style={{ color: 'var(--signal)' }} />
                  Jerarquía de roles ({roles.length})
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                  {roles.slice(0, 32).map((role, idx) => (
                    <span key={role.id || idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '4px 10px', borderRadius: 999, background: 'var(--raised)', border: '1px solid var(--border)' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: formatRoleHex(role.color) }} />
                      @{role.name}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <History size={15} style={{ color: 'var(--success)' }} />
                  Puntos de restauración ({restorePoints.length})
                </h3>
                {restorePoints.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                    Se crean automáticamente antes de aplicar una plantilla sobre Discord.
                  </p>
                ) : (
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
                    {restorePoints.slice(0, 5).map(rp => (
                      <li key={rp.id} style={{ fontSize: 12.5, padding: '8px 10px', borderRadius: 8, background: 'var(--raised)' }}>
                        <strong>{rp.summary || `${rp.channelCount ?? 0} canales · ${rp.roleCount ?? 0} roles`}</strong>
                        {rp.createdAt ? <span style={{ display: 'block', color: 'var(--muted)', fontSize: 11 }}>{new Date(rp.createdAt).toLocaleString('es-ES')}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
