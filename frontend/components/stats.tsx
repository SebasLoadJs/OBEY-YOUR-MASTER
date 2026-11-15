'use client'

import { useCallback, useEffect, useState } from 'react'
import { BarChart3, Hash, RefreshCw, ShieldAlert, Ticket, Users } from 'lucide-react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { cachedRequest } from '../lib/panel-cache'
import type { Guild } from '../lib/player-state'

type GuildStats = {
  guild: {
    memberCount: number
    onlineCount: number
    idleCount: number
    dndCount: number
    offlineCount: number
    textChannels: number
    voiceChannels: number
    categories: number
    channelCount: number
    roleCount: number
    warnCount: number
    ticketCount: number
  }
  topRoles: Array<{ name: string; color: string; count: number }>
  inviteLeaderboard: Array<{ id: string; username: string; avatar?: string | null; invites: number; total: number }>
}

export function StatsPanel({ guild }: { guild: Guild }) {
  const [data, setData] = useState<GuildStats | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (force = false) => {
    setLoading(true)
    try {
      const res = await cachedRequest<GuildStats>(`stats:${guild.id}`, `/api/guild/${guild.id}/stats`, { force })
      setData(res)
      if (force) toast.success('Estadísticas actualizadas')
    } catch {
      toast.error('No se pudieron cargar las estadísticas del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => {
    load(false)
  }, [load])

  const g = data?.guild
  const totalMembers = Math.max(1, g?.memberCount || 1)
  const maxRoleCount = Math.max(1, ...(data?.topRoles.map(r => r.count) || [1]))

  const cards = g
    ? [
        { icon: Users, color: 'var(--text)', label: 'Miembros', value: g.memberCount, sub: `${g.onlineCount} en línea` },
        { icon: Hash, color: 'var(--text-secondary)', label: 'Canales', value: g.channelCount, sub: `${g.textChannels} texto · ${g.voiceChannels} voz` },
        { icon: ShieldAlert, color: 'var(--signal)', label: 'Advertencias', value: g.warnCount, sub: `${g.roleCount} roles totales` },
        { icon: Ticket, color: 'var(--gold)', label: 'Tickets', value: g.ticketCount, sub: `${g.categories} categorías` },
      ]
    : []

  return (
    <section className="panel-card" aria-labelledby="stats-title" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="stats-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={18} style={{ color: 'var(--signal)' }} />
            Estadísticas en vivo
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            Actividad, distribución de presencia, roles y top de invitaciones en <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={() => load(true)} disabled={loading} style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {loading && !data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 100 }} />
          ))}
        </div>
      ) : data && g ? (
        <div style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            {cards.map(({ icon: Icon, color, label, value, sub }) => (
              <motion.article
                key={label}
                whileHover={{ y: -2 }}
                style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--muted)' }}>
                  <Icon size={14} style={{ color }} /> {label}
                </span>
                <strong style={{ display: 'block', fontSize: 25, marginTop: 6 }}>{value.toLocaleString('es-ES')}</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{sub}</span>
              </motion.article>
            ))}
          </div>

          {/* Presence breakdown bar */}
          <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
              <strong>Distribución de presencia</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#34d399' }} /> En línea: {g.onlineCount}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} /> Ausente: {g.idleCount}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ff3b4e' }} /> No molestar: {g.dndCount}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#525866' }} /> Offline: {Math.max(0, g.offlineCount)}
                </span>
              </div>
            </div>
            <div style={{ height: 10, borderRadius: 999, background: '#202431', overflow: 'hidden', display: 'flex' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(g.onlineCount / totalMembers) * 100}%` }}
                transition={{ duration: 0.45 }}
                style={{ background: '#34d399' }}
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(g.idleCount / totalMembers) * 100}%` }}
                transition={{ duration: 0.45, delay: 0.05 }}
                style={{ background: '#f59e0b' }}
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(g.dndCount / totalMembers) * 100}%` }}
                transition={{ duration: 0.45, delay: 0.1 }}
                style={{ background: '#ff3b4e' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15.5 }}>Roles principales</h3>
              {data.topRoles.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Sin roles destacados.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 10 }}>
                  {data.topRoles.map(role => (
                    <li key={role.name} style={{ display: 'grid', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: role.color }} />
                          {role.name}
                        </span>
                        <span className="obey-mono" style={{ color: 'var(--muted)' }}>{role.count}</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 999, background: 'var(--raised)', overflow: 'hidden' }}>
                        <div style={{ width: `${(role.count / maxRoleCount) * 100}%`, height: '100%', background: role.color, borderRadius: 999 }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15.5 }}>Top invitaciones</h3>
              {data.inviteLeaderboard.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Aún no hay invitaciones registradas.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                  {data.inviteLeaderboard.map((entry, idx) => (
                    <li
                      key={entry.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'var(--raised)',
                        fontSize: 13,
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span className="obey-mono" style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 700 }}>#{idx + 1}</span>
                        {entry.avatar ? (
                          <img src={entry.avatar} alt="" width={24} height={24} style={{ borderRadius: '50%' }} />
                        ) : null}
                        <strong>{entry.username}</strong>
                      </span>
                      <span className="obey-mono" style={{ color: 'var(--muted)' }}>{entry.invites} válidas</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
