'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Ban, Check, Loader2, Save, Shield, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

type AutoModConfig = {
  antispam: boolean
  antilinks: boolean
  antiinvite: boolean
  anticaps: boolean
  blockedWords: string[]
}

type ModCase = {
  caseId: number
  userId: string
  action: string
  reason: string
  active: boolean
  createdAt?: string
}

const EMPTY_AUTOMOD: AutoModConfig = {
  antispam: false,
  antilinks: false,
  antiinvite: false,
  anticaps: false,
  blockedWords: [],
}

export function ModerationModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [automod, setAutomod] = useState<AutoModConfig>(EMPTY_AUTOMOD)
  const [wordsRaw, setWordsRaw] = useState('')
  const [cases, setCases] = useState<ModCase[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    request<{ cases?: ModCase[]; automod?: AutoModConfig }>(`/api/guilds/${guildId}/moderation/cases`)
      .then((res) => {
        if (cancelled) return
        if (res.automod) {
          setAutomod(res.automod)
          setWordsRaw((res.automod.blockedWords || []).join(', '))
        }
        setCases(res.cases || [])
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [guildId])

  const saveAutomod = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    const blockedWords = wordsRaw
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean)
    const payload = { ...automod, blockedWords }

    try {
      const res = await request<{ automod?: AutoModConfig }>(`/api/guilds/${guildId}/moderation/automod`, {
        method: 'PUT',
        csrfToken,
        body: payload,
      })
      if (res.automod) setAutomod(res.automod)
      setNotice('Reglas de AutoMod actualizadas.')
      toast.success('Reglas de AutoMod actualizadas')
    } catch {
      setNotice('No se pudo guardar AutoMod.')
      toast.error('No se pudo guardar AutoMod')
    } finally {
      setSaving(false)
    }
  }

  const revokeCase = async (caseId: number) => {
    try {
      await request(`/api/guilds/${guildId}/moderation/cases/${caseId}/revoke`, {
        method: 'POST',
        csrfToken,
        body: { reason: 'Revocado desde el panel web' },
      })
      setCases((prev) => prev.map((c) => (c.caseId === caseId ? { ...c, active: false } : c)))
      setNotice(`Caso #${caseId} revocado.`)
    } catch {
      setNotice(`No pude revocar el caso #${caseId}.`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Moderación y AutoMod</h1>
          <p className="text-xs text-zinc-400">Filtros automáticos del servidor e historial de casos</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando moderación…
        </div>
      ) : (
        <>
          <form onSubmit={saveAutomod} className="space-y-4 rounded-2xl border border-white/10 bg-[#121217] p-6">
            <h2 className="text-sm font-bold text-white">Reglas de AutoMod</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['antispam', 'Anti-Spam', 'Limita ráfagas de mensajes repetidos'],
                  ['antilinks', 'Anti-Enlaces', 'Bloquea URLs externas no permitidas'],
                  ['antiinvite', 'Anti-Invitaciones', 'Bloquea enlaces de otros servidores Discord'],
                  ['anticaps', 'Anti-Mayúsculas', 'Evita mensajes escritos en mayúsculas'],
                ] as Array<[keyof Pick<AutoModConfig, 'antispam' | 'antilinks' | 'antiinvite' | 'anticaps'>, string, string]>
              ).map(([key, title, desc]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{title}</p>
                    <p className="text-[11px] text-zinc-400">{desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={automod[key]}
                    onChange={(e) => setAutomod((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="h-4 w-4 accent-rose-500"
                  />
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Palabras prohibidas (separadas por coma)
              </label>
              <input
                type="text"
                value={wordsRaw}
                onChange={(e) => setWordsRaw(e.target.value)}
                placeholder="Ej. palabra1, palabra2"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#181820] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500"
              />
            </div>

            {notice ? (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                <Check className="h-4 w-4 shrink-0" />
                {notice}
              </p>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Guardando…' : 'Guardar AutoMod'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-white/10 bg-[#121217] p-6">
            <div className="mb-4 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <h2 className="text-sm font-bold text-white">Casos recientes</h2>
            </div>

            {cases.length === 0 ? (
              <p className="text-xs text-zinc-500">No hay casos de moderación registrados.</p>
            ) : (
              <div className="space-y-2">
                {cases.map((c) => (
                  <div
                    key={c.caseId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white">
                        Caso #{c.caseId} · <span className="uppercase text-rose-400">{c.action}</span> · Usuario{' '}
                        <code className="text-zinc-300">{c.userId}</code>
                      </p>
                      <p className="mt-0.5 truncate text-zinc-400">{c.reason}</p>
                    </div>
                    {c.active ? (
                      <button
                        type="button"
                        onClick={() => void revokeCase(c.caseId)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <Ban className="h-3 w-3" />
                        Revocar
                      </button>
                    ) : (
                      <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-zinc-500">Inactivo</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
