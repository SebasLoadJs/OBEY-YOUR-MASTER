'use client'
import { useEffect, useState } from 'react'
import { ApiError, request } from '../lib/api'
import type { Guild } from '../lib/player-state'
import { Glyph } from './music'

type ChannelOption = { id: string; name: string }
type OverviewData = {
  settings: {
    prefix: string
    language: string
    djroles: string[]
    defaultVolume?: number
    defaultEqualizer?: string
  }
  channels: ChannelOption[]
}
type LogValues = {
  defaultChannel: string
  server: string | null
  members: string | null
  moderation: string | null
  messages: string | null
  voice: string | null
  excludedChannelIds: string[]
  includeMessageContent: boolean
}
type LogConfigResponse = {
  values: LogValues
  revision: string
}

const LOG_CATEGORIES = [
  ['server', 'Servidor', 'Canales, hilos, roles, emojis, stickers e invitaciones'],
  ['members', 'Miembros', 'Entradas, salidas, roles, apodos y boosts'],
  ['moderation', 'Moderación', 'Baneos, expulsiones, aislamientos y AutoMod'],
  ['messages', 'Mensajes', 'Ediciones, eliminaciones y adjuntos'],
  ['voice', 'Voz', 'Conexiones, cambios de canal, mute y ensordecido'],
] as const

export function SettingsPanel({ guild, csrfToken, openWelcome }: { guild: Guild; csrfToken: string; openWelcome: () => void }) {
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [logValues, setLogValues] = useState<LogValues | null>(null)
  const [revision, setRevision] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  useEffect(() => {
    setStatus(null)
    request<OverviewData>(`/api/guild/${guild.id}/overview`).then(setOverview).catch(() => {})
    request<LogConfigResponse>(`/api/guilds/${guild.id}/logs/config`).then(data => {
      setLogValues(data.values)
      setRevision(data.revision)
    }).catch(() => {})
  }, [guild.id])

  const saveLogs = async () => {
    if (!logValues || saving) return
    setSaving(true)
    setStatus(null)
    try {
      const updated = await request<LogConfigResponse>(`/api/guilds/${guild.id}/logs/config`, {
        method: 'PUT',
        csrfToken,
        body: { patch: logValues, revision },
      })
      setLogValues(updated.values)
      setRevision(updated.revision)
      setStatus({ kind: 'ok', text: 'Configuración de registros guardada correctamente.' })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'setup_conflict') {
        const latest = await request<LogConfigResponse>(`/api/guilds/${guild.id}/logs/config`).catch(() => null)
        if (latest) {
          setLogValues(latest.values)
          setRevision(latest.revision)
        }
        setStatus({ kind: 'err', text: 'Los ajustes cambiaron desde otro lugar. Se han recargado los actuales.' })
      } else {
        setStatus({ kind: 'err', text: 'No se pudo guardar la configuración de registros.' })
      }
    } finally {
      setSaving(false)
    }
  }

  const s = overview?.settings
  const channels = overview?.channels || []

  return (
    <section className="settings-overview" aria-labelledby="settings-title">
      <header className="settings-heading">
        <div>
          <h2 id="settings-title">Configuración del servidor</h2>
          <p>Ajustes generales, bienvenida y registros de eventos de {guild.name}.</p>
        </div>
      </header>

      {s && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 18 }}>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Prefijo</span>
            <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{s.prefix}</strong>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Idioma</span>
            <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{s.language.toUpperCase()}</strong>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Roles DJ</span>
            <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{s.djroles?.length || 0}</strong>
          </div>
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--raised)', border: '1px solid var(--border)' }}>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>Volumen / EQ</span>
            <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{s.defaultVolume ?? 80}% · {s.defaultEqualizer || 'flat'}</strong>
          </div>
        </div>
      )}

      {logValues && (
        <div style={{ padding: 18, borderRadius: 14, background: 'var(--raised)', border: '1px solid var(--border)', marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>Registros de eventos (Logs)</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
                Configura el canal general, destinos por categoría y contenido de mensajes.
              </p>
            </div>
            <button className="primary" type="button" disabled={saving} onClick={saveLogs}>
              {saving ? 'Guardando…' : 'Guardar registros'}
            </button>
          </div>

          {status && (
            <p role="status" style={{ margin: '0 0 12px', fontSize: 13, color: status.kind === 'ok' ? '#57f287' : '#ed4245' }}>
              {status.text}
            </p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <span>Canal general de registros</span>
              <select
                value={logValues.defaultChannel || 'no'}
                onChange={e => setLogValues({ ...logValues, defaultChannel: e.target.value })}
                style={{ padding: 8, borderRadius: 8, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
              >
                <option value="no">Desactivado</option>
                {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </label>

            {LOG_CATEGORIES.map(([key, title, hint]) => (
              <label key={key} title={hint} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <span>{title}</span>
                <select
                  value={logValues[key] === null ? 'inherit' : logValues[key] || 'no'}
                  onChange={e => setLogValues({ ...logValues, [key]: e.target.value === 'inherit' ? null : e.target.value })}
                  style={{ padding: 8, borderRadius: 8, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}
                >
                  <option value="inherit">Usar canal general</option>
                  <option value="no">Desactivado</option>
                  {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
              </label>
            ))}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={logValues.includeMessageContent !== false}
              onChange={e => setLogValues({ ...logValues, includeMessageContent: e.target.checked })}
            />
            <span>Incluir texto y adjuntos de mensajes editados o eliminados</span>
          </label>
        </div>
      )}

      <div className="settings-options">
        <button className="settings-option" onClick={openWelcome}>
          <Glyph name="profile" />
          <div>
            <h3>Bienvenida</h3>
            <p>Elige el canal, escribe el mensaje y revisa cómo lo recibirán los nuevos miembros.</p>
            <span>Configurar bienvenida →</span>
          </div>
        </button>
      </div>
    </section>
  )
}
