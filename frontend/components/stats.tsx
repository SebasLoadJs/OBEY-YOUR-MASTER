'use client'
import { useCallback, useEffect, useState } from 'react'
import { BarChart3, RefreshCw, Users, Hash, ShieldAlert, Ticket } from 'lucide-react'
import { request } from '../lib/api'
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
  inviteLeaderboard: Array<{ id: string; username: string; invites: number; total: number }>
}

export function StatsPanel({ guild }: { guild: Guild }) {
  const [data, setData] = useState<GuildStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await request<GuildStats>(`/api/guild/${guild.id}/stats`)
      setData(res)
    } catch {
      setError('No se pudieron cargar las estadísticas del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => { load() }, [load])

  const g = data?.guild
  const cards = g ? [
    { icon: Users, label: 'Miembros', value: g.memberCount, sub: `${g.onlineCount} en línea` },
    { icon: Hash, label: 'Canales', value: g.channelCount, sub: `${g.textChannels} texto · ${g.voiceChannels} voz` },
    { icon: ShieldAlert, label: 'Advertencias', value: g.warnCount, sub: `${g.roleCount} roles` },
    { icon: Ticket, label: 'Tickets', value: g.ticketCount, sub: `${g.categories} categorías` },
  ] : []

  return (
    <section className="panel-card" aria-labelledby="stats-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 id="stats-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={18} /> Estadísticas
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Actividad, canales y roles principales en <strong>{guild.name}</strong>.
          </p>
        </div>
        <button type="button" className="secondary" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      {error && <p role="alert" style={{ color: 'var(--danger, #f23f43)', fontSize: 14 }}>{error}</p>}

      {loading && !data ? (
        <p style={{ color: 'var(--muted)' }}>Cargando estadísticas...</p>
      ) : data && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            {cards.map(({ icon: Icon, label, value, sub }) => (
              <article key={label} style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted)' }}>
                  <Icon size={14} /> {label}
                </span>
                <strong style={{ display: 'block', fontSize: 22, marginTop: 4 }}>{value.toLocaleString('es-ES')}</strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{sub}</span>
              </article>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <div style={{ padding: 16, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Roles principales</h3>
              {data.topRoles.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Sin roles destacados.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
                  {data.topRoles.map(role => (
                    <li key={role.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: role.color }} />
                        {role.name}
                      </span>
                      <span style={{ color: 'var(--muted)' }}>{role.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div style={{ padding: 16, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Top invitaciones</h3>
              {data.inviteLeaderboard.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>Aún no hay invitaciones registradas.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
                  {data.inviteLeaderboard.map(entry => (
                    <li key={entry.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>{entry.username}</span>
                      <span style={{ color: 'var(--muted)' }}>{entry.invites} válidas</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
