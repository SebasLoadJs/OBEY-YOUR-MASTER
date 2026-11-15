'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Plus, RefreshCw, Save, X } from 'lucide-react'
import { ApiError, request } from '../../lib/api'
import { CustomSelect } from '../CustomSelect'
import { OBEY_INPUT_CLASS, ObeySwitch } from '../ui/Controls'

interface LanguageOption {
  code?: string
  id?: string
  label?: string
  name?: string
}

interface RoleOption {
  id: string
  name: string
  color?: string
}

interface EqualizerOption {
  id: string
  label: string
}

interface OverviewSettings {
  prefix?: string
  prefixRevision?: string
  language?: string
  languageRevision?: string
  djroles?: string[]
  djRolesRevision?: string
  defaultVolume?: number
  defaultEqualizer?: string
  autoplay?: boolean
  musicDefaultsRevision?: string
}

interface OverviewPayload {
  settings?: OverviewSettings
  languages?: LanguageOption[]
  equalizerProfiles?: Record<string, { label?: string; name?: string } | string> | Array<{ id?: string; value?: string; label?: string; name?: string }>
  djRoleOptions?: RoleOption[]
  roles?: RoleOption[]
}

const FALLBACK_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: 'es', label: 'Español (es)' },
  { code: 'en', label: 'English (en)' },
]

const FALLBACK_EQ: EqualizerOption[] = [
  { id: 'flat', label: 'Plano (Sin EQ)' },
  { id: 'bassboost', label: 'Bass Boost' },
  { id: 'nightcore', label: 'Nightcore' },
  { id: 'vaporwave', label: 'Vaporwave' },
  { id: 'treble', label: 'Agudos claros' },
]

function normalizeEqualizers(raw: OverviewPayload['equalizerProfiles']): EqualizerOption[] {
  if (!raw) return FALLBACK_EQ
  if (Array.isArray(raw)) {
    const items = raw
      .map((item) => {
        const id = item.id || item.value || ''
        return id ? { id, label: item.label || item.name || id } : null
      })
      .filter((x): x is EqualizerOption => Boolean(x))
    return items.length > 0 ? items : FALLBACK_EQ
  }
  const entries = Object.entries(raw).map(([id, val]) => ({
    id,
    label: typeof val === 'string' ? val : val?.label || val?.name || id,
  }))
  return entries.length > 0 ? entries : FALLBACK_EQ
}

export function ServerSettingsModule({ guildId, csrfToken }: { guildId: string; csrfToken: string }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [prefix, setPrefix] = useState('!')
  const [language, setLanguage] = useState('es')
  const [djRoles, setDjRoles] = useState<string[]>([])
  const [pendingRoleId, setPendingRoleId] = useState('')
  const [defaultVolume, setDefaultVolume] = useState(80)
  const [autoplay, setAutoplay] = useState(true)
  const [defaultEqualizer, setDefaultEqualizer] = useState('flat')

  const [revisions, setRevisions] = useState({
    prefixRevision: '',
    languageRevision: '',
    djRolesRevision: '',
    musicDefaultsRevision: '',
  })
  const [initialSnapshot, setInitialSnapshot] = useState({
    prefix: '!',
    language: 'es',
    djRoles: [] as string[],
    defaultVolume: 80,
    autoplay: true,
    defaultEqualizer: 'flat',
  })

  const [languages, setLanguages] = useState<Array<{ code: string; label: string }>>(FALLBACK_LANGUAGES)
  const [equalizers, setEqualizers] = useState<EqualizerOption[]>(FALLBACK_EQ)
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([])

  const applyOverview = useCallback((data: OverviewPayload) => {
    const s = data.settings || {}
    const nextPrefix = s.prefix || '!'
    const nextLang = s.language || 'es'
    const nextDjRoles = Array.isArray(s.djroles) ? s.djroles.map(String) : []
    const nextVol = typeof s.defaultVolume === 'number' ? s.defaultVolume : 80
    const nextAutoplay = Boolean(s.autoplay)
    const nextEq = s.defaultEqualizer || 'flat'

    setPrefix(nextPrefix)
    setLanguage(nextLang)
    setDjRoles(nextDjRoles)
    setDefaultVolume(nextVol)
    setAutoplay(nextAutoplay)
    setDefaultEqualizer(nextEq)
    setRevisions({
      prefixRevision: s.prefixRevision || '',
      languageRevision: s.languageRevision || '',
      djRolesRevision: s.djRolesRevision || '',
      musicDefaultsRevision: s.musicDefaultsRevision || '',
    })
    setInitialSnapshot({
      prefix: nextPrefix,
      language: nextLang,
      djRoles: nextDjRoles,
      defaultVolume: nextVol,
      autoplay: nextAutoplay,
      defaultEqualizer: nextEq,
    })

    if (Array.isArray(data.languages) && data.languages.length > 0) {
      const normalized = data.languages
        .map((item) => {
          const code = item.code || item.id || ''
          return code ? { code, label: item.label || item.name || code } : null
        })
        .filter((x): x is { code: string; label: string } => Boolean(x))
      if (normalized.length > 0) setLanguages(normalized)
    }

    setEqualizers(normalizeEqualizers(data.equalizerProfiles))

    const roleMap = new Map<string, RoleOption>()
    for (const r of data.roles || []) {
      if (r?.id) roleMap.set(r.id, r)
    }
    for (const r of data.djRoleOptions || []) {
      if (r?.id && !roleMap.has(r.id)) roleMap.set(r.id, r)
    }
    setAvailableRoles(Array.from(roleMap.values()))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await request<OverviewPayload>(`/api/guild/${guildId}/overview`)
      applyOverview(data)
    } catch {
      setError('No se pudo cargar la configuración del servidor.')
    } finally {
      setLoading(false)
    }
  }, [guildId, applyOverview])

  useEffect(() => {
    void load()
  }, [load])

  const roleLookup = useMemo(() => new Map(availableRoles.map((r) => [r.id, r])), [availableRoles])
  const selectableRoles = useMemo(
    () => availableRoles.filter((r) => !djRoles.includes(r.id)),
    [availableRoles, djRoles]
  )

  const addDjRole = (roleId: string) => {
    if (!roleId || djRoles.includes(roleId)) return
    setDjRoles((prev) => [...prev, roleId])
    setPendingRoleId('')
  }

  const removeDjRole = (roleId: string) => {
    setDjRoles((prev) => prev.filter((id) => id !== roleId))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)

    const cleanPrefix = prefix.trim() || '!'
    const nextRevs = { ...revisions }
    const savedParts: string[] = []

    const djChanged =
      djRoles.length !== initialSnapshot.djRoles.length ||
      djRoles.some((id, idx) => id !== initialSnapshot.djRoles[idx])
    const musicChanged =
      defaultVolume !== initialSnapshot.defaultVolume ||
      autoplay !== initialSnapshot.autoplay ||
      defaultEqualizer !== initialSnapshot.defaultEqualizer

    try {
      if (cleanPrefix !== initialSnapshot.prefix) {
        const res = await request<{ prefix?: string; prefixRevision?: string }>(`/dashboard/${guildId}`, {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'prefix',
            prefix: cleanPrefix,
            prefixRevision: nextRevs.prefixRevision,
          },
        })
        if (res.prefixRevision) nextRevs.prefixRevision = res.prefixRevision
        if (res.prefix) setPrefix(res.prefix)
        savedParts.push('prefijo')
      }

      if (language !== initialSnapshot.language) {
        const res = await request<{ language?: string; languageRevision?: string }>(`/dashboard/${guildId}`, {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'language',
            language,
            languageRevision: nextRevs.languageRevision,
          },
        })
        if (res.languageRevision) nextRevs.languageRevision = res.languageRevision
        if (res.language) setLanguage(res.language)
        savedParts.push('idioma')
      }

      if (djChanged) {
        const res = await request<{ djroles?: string[]; djRolesRevision?: string }>(`/dashboard/${guildId}`, {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'djRoles',
            djRoles,
            djRolesRevision: nextRevs.djRolesRevision,
          },
        })
        if (res.djRolesRevision) nextRevs.djRolesRevision = res.djRolesRevision
        if (Array.isArray(res.djroles)) setDjRoles(res.djroles)
        savedParts.push('roles DJ')
      }

      if (musicChanged) {
        const res = await request<{
          defaultVolume?: number
          autoplay?: boolean
          defaultEqualizer?: string
          musicDefaultsRevision?: string
        }>(`/dashboard/${guildId}`, {
          method: 'POST',
          csrfToken,
          body: {
            _intent: 'musicDefaults',
            defaultVolume,
            autoplay,
            defaultEqualizer,
            musicDefaultsRevision: nextRevs.musicDefaultsRevision,
          },
        })
        if (res.musicDefaultsRevision) nextRevs.musicDefaultsRevision = res.musicDefaultsRevision
        if (typeof res.defaultVolume === 'number') setDefaultVolume(res.defaultVolume)
        if (typeof res.autoplay === 'boolean') setAutoplay(res.autoplay)
        if (res.defaultEqualizer) setDefaultEqualizer(res.defaultEqualizer)
        savedParts.push('valores musicales')
      }

      if (savedParts.length === 0) {
        setNotice('No había cambios pendientes.')
      } else {
        setRevisions(nextRevs)
        setInitialSnapshot({
          prefix: cleanPrefix,
          language,
          djRoles,
          defaultVolume,
          autoplay,
          defaultEqualizer,
        })
        setNotice(`Guardado correctamente: ${savedParts.join(', ')}.`)
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('La configuración cambió desde Discord u otra sesión. Recargando valores actuales…')
        await load()
      } else {
        setError(err instanceof Error ? err.message : 'Error al guardar los cambios.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-white/10 bg-[#121216]">
        <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-white/10 bg-[#121216] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-lg font-bold text-white">Configuración General y Música</h2>
          <p className="text-xs text-zinc-400">
            Ajusta el prefijo, idioma, roles DJ del servidor y defaults del reproductor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar cambios
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Prefijo del Bot</label>
          <input
            type="text"
            maxLength={5}
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            className={OBEY_INPUT_CLASS}
          />
          <p className="text-[11px] text-zinc-500">Se usa para comandos de texto clásicos (ej. !play).</p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Idioma del Bot</label>
          <CustomSelect
            ariaLabel="Idioma del Bot"
            value={language}
            onChange={setLanguage}
            options={languages.map((lang) => ({ value: lang.code, label: lang.label }))}
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Roles de DJ</label>
          <div className="flex flex-wrap gap-2">
            {djRoles.length === 0 ? (
              <span className="rounded-lg border border-dashed border-white/10 px-3 py-1.5 text-xs text-zinc-500">
                Sin roles DJ asignados (solo administradores / permisos de voz).
              </span>
            ) : (
              djRoles.map((roleId) => {
                const role = roleLookup.get(roleId)
                return (
                  <span
                    key={roleId}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-200"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: role?.color || '#f43f5e' }}
                    />
                    @{role?.name || roleId}
                    <button
                      type="button"
                      onClick={() => removeDjRole(roleId)}
                      aria-label={`Quitar rol ${role?.name || roleId}`}
                      className="rounded-full p-0.5 text-rose-300 hover:bg-rose-500/20 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )
              })
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <div className="min-w-0 flex-1">
              <CustomSelect
                ariaLabel="Añadir rol DJ"
                value={pendingRoleId}
                disabled={selectableRoles.length === 0}
                onChange={(val) => {
                  if (val) addDjRole(val)
                }}
                placeholder={
                  selectableRoles.length === 0 ? 'No hay más roles disponibles' : 'Selecciona un rol para añadir como DJ…'
                }
                options={[
                  {
                    value: '',
                    label:
                      selectableRoles.length === 0
                        ? 'No hay más roles disponibles'
                        : 'Selecciona un rol para añadir como DJ…',
                  },
                  ...selectableRoles.map((role) => ({
                    value: role.id,
                    label: `@${role.name}`,
                    dotColor: role.color || '#f43f5e',
                  })),
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => addDjRole(pendingRoleId)}
              disabled={!pendingRoleId}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">Estos roles pueden controlar colas, saltar pistas y ajustar filtros.</p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Ecualizador Predeterminado
          </label>
          <CustomSelect
            ariaLabel="Ecualizador predeterminado"
            value={defaultEqualizer}
            onChange={setDefaultEqualizer}
            options={equalizers.map((eq) => ({ value: eq.id, label: eq.label }))}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Volumen Inicial</label>
            <span className="text-xs font-mono font-bold text-rose-400">{defaultVolume}%</span>
          </div>
          {(() => {
            const volPct = Math.max(0, Math.min(100, ((defaultVolume - 5) / 145) * 100))
            return (
              <input
                type="range"
                min={5}
                max={150}
                value={defaultVolume}
                onChange={(e) => setDefaultVolume(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #f43f5e ${volPct}%, rgba(255,255,255,0.14) ${volPct}%)`,
                }}
                className="obey-range h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15"
              />
            )
          })()}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/5 bg-black/20 p-4 md:col-span-2">
          <div>
            <div className="text-sm font-semibold text-white">Reproducción Automática (Autoplay)</div>
            <div className="text-xs text-zinc-400">Busca pistas similares automáticamente cuando termina la cola.</div>
          </div>
          <ObeySwitch
            checked={autoplay}
            onChange={setAutoplay}
            ariaLabel="Reproducción automática"
          />
        </div>
      </div>
    </form>
  )
}
