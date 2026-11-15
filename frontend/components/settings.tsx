'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, Disc, Globe, Hash, Shield, Sliders, Sparkles, Terminal } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, request } from '../lib/api'
import { cachedRequest, getPanelCache, invalidatePanelCache } from '../lib/panel-cache'
import type { Guild } from '../lib/player-state'
import { Glyph } from './music'

type ChannelOption = { id: string; name: string }
type RoleOption = { id: string; name: string; color?: string }
type LangOption = { code: string; name?: string; label?: string }

type OverviewData = {
  settings: {
    prefix: string
    prefixRevision: string
    language: string
    languageRevision: string
    djroles: string[]
    djRolesRevision: string
    defaultVolume?: number
    autoplay?: boolean
    defaultEqualizer?: string
    musicDefaultsRevision: string
    musicChannel?: string | null
    birthdayChannel?: string | null
    automeme?: string
    autoembed?: unknown[]
    mute?: { roleId?: string | null }
    leave?: { channel?: string | null; msg?: string | null }
    antispam?: { enabled?: number | boolean }
    antilink?: { enabled?: number | boolean }
    anticaps?: { enabled?: number | boolean }
    antidiscord?: { enabled?: boolean; mute_amount?: number }
    antimention?: { enabled?: boolean; limit?: number }
    antiselfbot?: { enabled?: boolean }
    autowarn?: {
      antispam?: boolean
      antilinks?: boolean
      anticaps?: boolean
      antidiscord?: boolean
      antimention?: boolean
      antiselfbot?: boolean
    }
    welcomeRevision?: string
  }
  languages?: LangOption[]
  equalizerProfiles?: Record<string, string>
  djRoleOptions?: RoleOption[]
  channels: ChannelOption[]
  roles?: RoleOption[]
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

function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label className="obey-switch">
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13.5 }}>{label}</div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{hint}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
      <span className="obey-switch-track" data-on={checked ? 'true' : 'false'} aria-hidden="true">
        <span className="obey-switch-thumb" />
      </span>
    </label>
  )
}

export function SettingsPanel({ guild, csrfToken, openWelcome }: { guild: Guild; csrfToken: string; openWelcome: () => void }) {
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(true)

  // Live editable fields
  const [prefix, setPrefix] = useState('!')
  const [prefixRev, setPrefixRev] = useState('')
  const [savingPrefix, setSavingPrefix] = useState(false)

  const [language, setLanguage] = useState('es')
  const [langRev, setLangRev] = useState('')
  const [savingLang, setSavingLang] = useState(false)

  const [defaultVolume, setDefaultVolume] = useState(100)
  const [defaultEq, setDefaultEq] = useState('off')
  const [autoplay, setAutoplay] = useState(false)
  const [musicRev, setMusicRev] = useState('')
  const [savingMusic, setSavingMusic] = useState(false)

  const [djRoles, setDjRoles] = useState<string[]>([])
  const [djRev, setDjRev] = useState('')
  const [savingDj, setSavingDj] = useState(false)

  const [musicChannel, setMusicChannel] = useState('')
  const [birthdayChannel, setBirthdayChannel] = useState('')
  const [leaveChannel, setLeaveChannel] = useState('')
  const [leaveMessage, setLeaveMessage] = useState('')
  const [muteRole, setMuteRole] = useState('')
  const [antiSpam, setAntiSpam] = useState(false)
  const [antiLinks, setAntiLinks] = useState(false)
  const [antiCaps, setAntiCaps] = useState(false)
  const [antiDiscord, setAntiDiscord] = useState(false)
  const [antiDiscordMute, setAntiDiscordMute] = useState(2)
  const [antiMention, setAntiMention] = useState(false)
  const [antiMentionLimit, setAntiMentionLimit] = useState(5)
  const [antiSelfbot, setAntiSelfbot] = useState(false)
  const [autoMeme, setAutoMeme] = useState(false)
  const [savingGeneral, setSavingGeneral] = useState(false)

  const [logValues, setLogValues] = useState<LogValues | null>(null)
  const [logRev, setLogRev] = useState('')
  const [savingLogs, setSavingLogs] = useState(false)
  const [tab, setTab] = useState<'general' | 'audio' | 'automod' | 'logs'>('general')

  const hydrateOverview = useCallback((data: OverviewData) => {
    setOverview(data)
    const s = data.settings
    setPrefix(s.prefix || '!')
    setPrefixRev(s.prefixRevision || '')
    setLanguage(s.language || 'es')
    setLangRev(s.languageRevision || '')
    setDefaultVolume(typeof s.defaultVolume === 'number' ? s.defaultVolume : 100)
    setDefaultEq(s.defaultEqualizer || 'off')
    setAutoplay(Boolean(s.autoplay))
    setMusicRev(s.musicDefaultsRevision || '')
    setDjRoles(Array.isArray(s.djroles) ? s.djroles : [])
    setDjRev(s.djRolesRevision || '')

    setMusicChannel(s.musicChannel || '')
    setBirthdayChannel(s.birthdayChannel || '')
    setLeaveChannel(s.leave?.channel && s.leave.channel !== 'nochannel' ? s.leave.channel : '')
    setLeaveMessage(s.leave?.msg || '')
    setMuteRole(s.mute?.roleId || '')
    setAntiSpam(Boolean(s.antispam?.enabled || s.autowarn?.antispam))
    setAntiLinks(Boolean(s.antilink?.enabled || s.autowarn?.antilinks))
    setAntiCaps(Boolean(s.anticaps?.enabled || s.autowarn?.anticaps))
    setAntiDiscord(Boolean(s.antidiscord?.enabled || s.autowarn?.antidiscord))
    setAntiDiscordMute(Number(s.antidiscord?.mute_amount || 2))
    setAntiMention(Boolean(s.antimention?.enabled || s.autowarn?.antimention))
    setAntiMentionLimit(Number(s.antimention?.limit || 5))
    setAntiSelfbot(Boolean(s.antiselfbot?.enabled || s.autowarn?.antiselfbot))
    setAutoMeme(s.automeme === 'enabled')
  }, [])

  const loadAll = useCallback(async (force = false) => {
    const cachedOv = force ? null : getPanelCache<OverviewData>(`overview:${guild.id}`)
    const cachedLogs = force ? null : getPanelCache<LogConfigResponse>(`logs:${guild.id}`)
    if (cachedOv) {
      hydrateOverview(cachedOv)
      if (cachedLogs) {
        setLogValues(cachedLogs.values)
        setLogRev(cachedLogs.revision)
      }
      setLoading(false)
    } else {
      setLoading(true)
    }
    try {
      const [ov, logs] = await Promise.all([
        cachedRequest<OverviewData>(`overview:${guild.id}`, `/api/guild/${guild.id}/overview`, { force }),
        cachedRequest<LogConfigResponse>(`logs:${guild.id}`, `/api/guilds/${guild.id}/logs/config`, { force }).catch(() => null),
      ])
      hydrateOverview(ov)
      if (logs) {
        setLogValues(logs.values)
        setLogRev(logs.revision)
      }
    } catch {
      toast.error('No se pudo cargar la configuración actual del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id, hydrateOverview])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const savePrefix = async () => {
    if (savingPrefix) return
    setSavingPrefix(true)
    try {
      const res = await request<{ prefix: string; prefixRevision: string }>(`/dashboard/${guild.id}`, {
        method: 'POST',
        csrfToken,
        body: { _intent: 'prefix', prefix: prefix.trim(), prefixRevision: prefixRev },
      })
      setPrefix(res.prefix)
      setPrefixRev(res.prefixRevision)
      invalidatePanelCache(`overview:${guild.id}`)
      toast.success(`Prefijo actualizado a "${res.prefix}"`)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'setup_conflict') {
        await loadAll(true)
        toast.warning('El prefijo cambió en otro lugar. Datos sincronizados.')
      } else {
        toast.error('Prefijo inválido (máx. 5 caracteres sin espacios).')
      }
    } finally {
      setSavingPrefix(false)
    }
  }

  const saveLanguage = async (nextLang: string) => {
    if (savingLang) return
    setLanguage(nextLang)
    setSavingLang(true)
    try {
      const res = await request<{ language: string; languageRevision: string }>(`/dashboard/${guild.id}`, {
        method: 'POST',
        csrfToken,
        body: { _intent: 'language', language: nextLang, languageRevision: langRev },
      })
      setLanguage(res.language)
      setLangRev(res.languageRevision)
      invalidatePanelCache(`overview:${guild.id}`)
      toast.success(`Idioma cambiado a ${res.language.toUpperCase()} al instante`)
    } catch (error) {
      await loadAll(true)
      toast.error(error instanceof ApiError && error.code === 'language_conflict' ? 'El idioma había cambiado; se recargó el valor actual.' : 'No se pudo guardar el idioma.')
    } finally {
      setSavingLang(false)
    }
  }

  const saveMusicDefaults = async () => {
    if (savingMusic) return
    setSavingMusic(true)
    try {
      const res = await request<{ defaultVolume: number; autoplay: boolean; defaultEqualizer: string; musicDefaultsRevision: string }>(
        `/dashboard/${guild.id}`,
        {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'musicDefaults',
            defaultVolume: String(defaultVolume),
            ...(autoplay ? { autoplay: 'on' } : {}),
            defaultEqualizer: defaultEq,
            musicDefaultsRevision: musicRev,
          },
        }
      )
      setDefaultVolume(res.defaultVolume)
      setAutoplay(res.autoplay)
      setDefaultEq(res.defaultEqualizer)
      setMusicRev(res.musicDefaultsRevision)
      invalidatePanelCache(`overview:${guild.id}`)
      toast.success('Ajustes de audio por defecto guardados en vivo')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'setup_conflict') await loadAll(true)
      toast.error(error instanceof ApiError ? error.message : 'No se pudieron guardar los ajustes de audio.')
    } finally {
      setSavingMusic(false)
    }
  }

  const toggleDjRole = (roleId: string) => {
    setDjRoles(prev => (prev.includes(roleId) ? prev.filter(id => id !== roleId) : [...prev, roleId]))
  }

  const saveDjRoles = async () => {
    if (savingDj) return
    setSavingDj(true)
    try {
      const res = await request<{ djroles: string[]; djRolesRevision: string }>(`/dashboard/${guild.id}`, {
        method: 'POST',
        csrfToken,
        body: { _intent: 'djRoles', djRoles, djRolesRevision: djRev },
      })
      setDjRoles(res.djroles)
      setDjRev(res.djRolesRevision)
      invalidatePanelCache(`overview:${guild.id}`)
      toast.success(`Roles DJ actualizados (${res.djroles.length} activos)`)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'setup_conflict') await loadAll(true)
      toast.error(error instanceof ApiError ? error.message : 'No se pudieron actualizar los roles DJ.')
    } finally {
      setSavingDj(false)
    }
  }

  const saveGeneralAndAutomod = async () => {
    if (savingGeneral) return
    setSavingGeneral(true)
    try {
      await request<{ ok: boolean }>(`/dashboard/${guild.id}`, {
        method: 'POST',
        csrfToken,
        body: {
          musicChannel: musicChannel || '',
          birthdayChannel: birthdayChannel || '',
          leaveChannel: leaveChannel || '',
          leaveMessage,
          muteRole: muteRole || '',
          antiSpam,
          antiLinks,
          antiCaps,
          antiDiscord,
          antiDiscordMute,
          antiMention,
          antiMentionLimit,
          antiSelfbot,
          autoMeme,
        },
      })
      invalidatePanelCache(`overview:${guild.id}`)
      toast.success('Canales y filtros AutoMod actualizados')
    } catch {
      toast.error('No se pudieron guardar los ajustes generales.')
    } finally {
      setSavingGeneral(false)
    }
  }

  const saveLogs = async () => {
    if (!logValues || savingLogs) return
    setSavingLogs(true)
    try {
      const updated = await request<LogConfigResponse>(`/api/guilds/${guild.id}/logs/config`, {
        method: 'PUT',
        csrfToken,
        body: { patch: logValues, revision: logRev },
      })
      setLogValues(updated.values)
      setLogRev(updated.revision)
      toast.success('Registros de eventos actualizados en tiempo real')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'setup_conflict') {
        const latest = await request<LogConfigResponse>(`/api/guilds/${guild.id}/logs/config`).catch(() => null)
        if (latest) {
          setLogValues(latest.values)
          setLogRev(latest.revision)
        }
        toast.warning('Los registros cambiaron en otro lugar; sincronizados.')
      } else {
        toast.error('No se pudo guardar la configuración de registros.')
      }
    } finally {
      setSavingLogs(false)
    }
  }

  const channels = overview?.channels || []
  const roles = (overview?.roles?.length ? overview.roles : overview?.djRoleOptions) || []
  const languages = overview?.languages?.length
    ? overview.languages
    : [
        { code: 'es', name: 'Español' },
        { code: 'en', name: 'English' },
      ]
  const eqProfiles = overview?.equalizerProfiles || {
    off: 'Sin ecualización',
    pop: 'Pop',
    bassboost: 'Bass Boost',
    metal: 'Metal',
    treblebass: 'Treble + Bass',
  }

  if (loading && !overview) {
    return (
      <section className="panel-card" style={{ display: 'grid', gap: 16 }}>
        <div className="obey-skeleton" style={{ height: 42, width: 260 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 150 }} />
          ))}
        </div>
      </section>
    )
  }

  const activeShields = [antiSpam, antiLinks, antiCaps, antiDiscord, antiMention, antiSelfbot, autoMeme].filter(Boolean).length

  return (
    <section className="settings-overview" aria-labelledby="settings-title" style={{ display: 'grid', gap: 18 }}>
      <div className="panel-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, padding: '16px 20px' }}>
        <div>
          <h2 id="settings-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 18 }}>
            <Sliders size={18} style={{ color: 'var(--signal)' }} />
            Configuración de {guild.name}
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            Personaliza el prefijo, idioma, roles DJ, AutoMod y canales de auditoría del servidor.
          </p>
        </div>

        <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label="Categorías de configuración">
          {(
            [
              { id: 'general', label: 'Identidad & Canales', icon: Terminal },
              { id: 'audio', label: `Audio & Roles DJ (${djRoles.length})`, icon: Disc },
              { id: 'automod', label: `AutoMod (${activeShields}/7)`, icon: Shield },
              ...(logValues ? [{ id: 'logs' as const, label: 'Registros / Logs', icon: Hash }] : []),
            ] satisfies Array<{ id: 'general' | 'audio' | 'automod' | 'logs'; label: string; icon: typeof Terminal }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`studio-chip-btn ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Identidad e Idioma + Canales dedicados */}
      {tab === 'general' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="panel-card" style={{ display: 'grid', gap: 18 }}>
            <div>
              <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 17 }}>
                <Terminal size={17} style={{ color: 'var(--signal)' }} />
                Identidad e Idioma
              </h3>
              <p style={{ color: 'var(--muted)', fontSize: 13.5, marginTop: 4 }}>
                Prefijo de comandos de texto y lenguaje de respuestas de OBEY en {guild.name}.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 10 }}>
                <label htmlFor="cfg-prefix" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
                  <Terminal size={14} style={{ color: 'var(--accent)' }} />
                  Prefijo del bot
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="cfg-prefix"
                    className="obey-field-input obey-mono"
                    maxLength={5}
                    value={prefix}
                    onChange={e => setPrefix(e.target.value)}
                  />
                  <button type="button" className="primary" style={{ minHeight: 40, flex: 'none' }} disabled={savingPrefix} onClick={savePrefix}>
                    {savingPrefix ? 'Guardando...' : 'Aplicar'}
                  </button>
                </div>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Los slash commands (/) siguen activos siempre.</span>
              </div>

              <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 10 }}>
                <label htmlFor="cfg-lang" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
                  <Globe size={14} style={{ color: 'var(--accent)' }} />
                  Idioma del servidor
                </label>
                <select
                  id="cfg-lang"
                  className="obey-field-select"
                  value={language}
                  disabled={savingLang}
                  onChange={e => saveLanguage(e.target.value)}
                >
                  {languages.map(lang => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label || lang.name || lang.code.toUpperCase()}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Se guarda automáticamente al elegir otro idioma.</span>
              </div>
            </div>
          </div>

          <div className="panel-card" style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 17 }}>
                  <Hash size={17} style={{ color: 'var(--accent)' }} />
                  Canales dedicados y despedidas
                </h3>
                <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
                  Asigna canales automáticos para pedidos de música, cumpleaños, rol mute y mensajes de salida.
                </p>
              </div>
              <button type="button" className="primary" style={{ minHeight: 38 }} disabled={savingGeneral} onClick={saveGeneralAndAutomod}>
                {savingGeneral ? 'Aplicando...' : 'Guardar canales'}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Canal dedicado de música</span>
                <select className="obey-field-select" value={musicChannel} onChange={e => setMusicChannel(e.target.value)}>
                  <option value="">Ninguno</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Canal de cumpleaños</span>
                <select className="obey-field-select" value={birthdayChannel} onChange={e => setBirthdayChannel(e.target.value)}>
                  <option value="">Ninguno</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Rol de silencio (Mute)</span>
                <select className="obey-field-select" value={muteRole} onChange={e => setMuteRole(e.target.value)}>
                  <option value="">Automático / Timeout</option>
                  {roles.map(r => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Canal de despedidas</span>
                <select className="obey-field-select" value={leaveChannel} onChange={e => setLeaveChannel(e.target.value)}>
                  <option value="">Desactivado</option>
                  {channels.map(c => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {leaveChannel ? (
              <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>Mensaje de despedida</span>
                <input
                  className="obey-field-input"
                  maxLength={500}
                  placeholder="Hasta pronto {user}, gracias por pasar por {guild}"
                  value={leaveMessage}
                  onChange={e => setLeaveMessage(e.target.value)}
                />
              </label>
            ) : null}
          </div>

          <button className="settings-option" onClick={openWelcome}>
            <Glyph name="profile" />
            <div>
              <h3>Editor de Bienvenida</h3>
              <p>Configura el mensaje de entrada con borrador, vista previa Discord y publicación controlada.</p>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={13} /> Abrir editor de bienvenida →
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Audio por defecto & Roles DJ */}
      {tab === 'audio' && (
        <div className="panel-card" style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 18 }}>
                <Disc size={18} style={{ color: 'var(--accent)' }} />
                Audio por defecto & Roles DJ
              </h3>
              <p style={{ color: 'var(--muted)', fontSize: 13.5, marginTop: 4 }}>
                Define volumen inicial, ecualizador predeterminado, Autoplay y qué roles pueden controlar la cola.
              </p>
            </div>
            <button type="button" className="primary" style={{ minHeight: 40 }} disabled={savingMusic} onClick={saveMusicDefaults}>
              {savingMusic ? 'Guardando...' : 'Guardar audio por defecto'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                <span style={{ fontWeight: 600 }}>Volumen inicial</span>
                <span className="obey-mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>{defaultVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                className="obey-slider"
                value={defaultVolume}
                onChange={e => setDefaultVolume(Number(e.target.value))}
              />
            </div>

            <label style={{ padding: 14, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 8, fontSize: 13.5 }}>
              <span style={{ fontWeight: 600 }}>Ecualizador inicial</span>
              <select className="obey-field-select" value={defaultEq} onChange={e => setDefaultEq(e.target.value)}>
                {Object.entries(eqProfiles).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <SwitchRow
              label="Autoplay automático"
              hint="Continúa con temas relacionados al terminar la cola"
              checked={autoplay}
              onChange={setAutoplay}
            />
          </div>

          <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>Roles con permiso DJ ({djRoles.length} seleccionados)</span>
              <button type="button" className="secondary" style={{ minHeight: 38, padding: '6px 14px' }} disabled={savingDj} onClick={saveDjRoles}>
                {savingDj ? 'Guardando...' : 'Guardar roles DJ'}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {roles.map(role => {
                const active = djRoles.includes(role.id)
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => toggleDjRole(role.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 600,
                      background: active ? 'rgba(255,59,78,0.16)' : 'var(--surface)',
                      border: `1px solid ${active ? 'rgba(255,59,78,0.5)' : 'var(--border)'}`,
                      color: active ? '#fff' : 'var(--muted)',
                    }}
                  >
                    {active ? <Check size={12} style={{ color: 'var(--signal)' }} /> : null}
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: role.color && role.color !== '#000000' ? role.color : '#8b92a5' }} />
                    @{role.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Automoderación */}
      {tab === 'automod' && (
        <div className="panel-card" style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 18 }}>
                <Shield size={18} style={{ color: 'var(--success)' }} />
                Escudos AutoMod ({activeShields}/7 activos)
              </h3>
              <p style={{ color: 'var(--muted)', fontSize: 13.5, marginTop: 4 }}>
                Activa o desactiva protecciones automáticas y aplica los cambios al instante.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="secondary"
                style={{ minHeight: 40, fontSize: 13 }}
                onClick={() => {
                  setAntiSpam(true)
                  setAntiLinks(true)
                  setAntiDiscord(true)
                  setAntiMention(true)
                  setAntiSelfbot(true)
                  toast.info('Perfil recomendado cargado. Pulsa "Aplicar filtros AutoMod" para guardarlo.')
                }}
              >
                <Sparkles size={14} style={{ marginRight: 5 }} /> Perfil recomendado
              </button>
              <button type="button" className="primary" style={{ minHeight: 40 }} disabled={savingGeneral} onClick={saveGeneralAndAutomod}>
                {savingGeneral ? 'Aplicando...' : 'Aplicar filtros AutoMod'}
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
            <SwitchRow label="Anti-Spam" hint="Detecta ráfagas repetitivas de mensajes" checked={antiSpam} onChange={setAntiSpam} />
            <SwitchRow label="Anti-Links" hint="Bloquea enlaces externos no autorizados" checked={antiLinks} onChange={setAntiLinks} />
            <SwitchRow label="Anti-Mayúsculas" hint="Controla mensajes en exceso de mayúsculas" checked={antiCaps} onChange={setAntiCaps} />
            <SwitchRow label="Anti-Invitaciones Discord" hint={`Silencia tras ${antiDiscordMute} avisos`} checked={antiDiscord} onChange={setAntiDiscord} />
            <SwitchRow label="Anti-Menciones Masivas" hint={`Máximo ${antiMentionLimit} menciones por mensaje`} checked={antiMention} onChange={setAntiMention} />
            <SwitchRow label="Anti-Selfbot" hint="Protección contra cuentas automatizadas" checked={antiSelfbot} onChange={setAntiSelfbot} />
            <SwitchRow label="Auto-Meme" hint="Contenido automático de humor comunitario" checked={autoMeme} onChange={setAutoMeme} />
          </div>
        </div>
      )}

      {/* Logs */}
      {tab === 'logs' && logValues && (
        <div className="panel-card" style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 18 }}>Registros de eventos (Logs)</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
                Configura el canal general, destinos por categoría y contenido de mensajes.
              </p>
            </div>
            <button className="primary" style={{ minHeight: 40 }} type="button" disabled={savingLogs} onClick={saveLogs}>
              {savingLogs ? 'Guardando…' : 'Guardar registros'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <span>Canal general de registros</span>
              <select
                className="obey-field-select"
                value={logValues.defaultChannel || 'no'}
                onChange={e => setLogValues({ ...logValues, defaultChannel: e.target.value })}
              >
                <option value="no">Desactivado</option>
                {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
              </select>
            </label>

            {LOG_CATEGORIES.map(([key, title, hint]) => (
              <label key={key} title={hint} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <span>{title}</span>
                <select
                  className="obey-field-select"
                  value={logValues[key] === null ? 'inherit' : logValues[key] || 'no'}
                  onChange={e => setLogValues({ ...logValues, [key]: e.target.value === 'inherit' ? null : e.target.value })}
                >
                  <option value="inherit">Usar canal general</option>
                  <option value="no">Desactivado</option>
                  {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                </select>
              </label>
            ))}
          </div>

          <SwitchRow
            label="Contenido en ediciones y borrados"
            hint="Incluir texto y adjuntos de mensajes editados o eliminados"
            checked={logValues.includeMessageContent !== false}
            onChange={checked => setLogValues({ ...logValues, includeMessageContent: checked })}
          />
        </div>
      )}
    </section>
  )
}
