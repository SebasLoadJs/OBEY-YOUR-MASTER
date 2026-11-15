'use client'

import { useCallback, useEffect, useState } from 'react'
import { Coins, ExternalLink, Loader2, RefreshCw, Trophy } from 'lucide-react'
import Link from 'next/link'
import { request, safeImageUrl } from '../../lib/api'

type RankEntry = {
  userId: string
  name: string
  avatarUrl?: string | null
  level: number
  points: number
}

type EconomyEntry = {
  userId: string
  name: string
  avatarUrl?: string | null
  coins: number
  bank: number
  total: number
}

export function LeaderboardModule({
  guildId,
  showPublicLink = true,
}: {
  guildId: string
  showPublicLink?: boolean
}) {
  const [tab, setTab] = useState<'rank' | 'economy'>('rank')
  const [ranking, setRanking] = useState<RankEntry[]>([])
  const [economy, setEconomy] = useState<EconomyEntry[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const res = await request<{ ranking?: RankEntry[]; economy?: EconomyEntry[] }>(
          `/api/public/leaderboard/${guildId}`
        )
        setRanking(res.ranking || [])
        setEconomy(res.economy || [])
      } catch {
        if (!silent) {
          setRanking([])
          setEconomy([])
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [guildId]
  )

  useEffect(() => {
    void load(false)
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void load(true)
      }
    }, 20_000)
    return () => clearInterval(timer)
  }, [load])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Clasificación (Rank y Economía)</h1>
            <p className="text-xs text-zinc-400">Top miembros por nivel de actividad y balance en vivo</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
          {showPublicLink ? (
            <Link
              href={`/leaderboard?guild=${guildId}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              Vista pública
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('rank')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            tab === 'rank' ? 'bg-rose-500 text-white' : 'border border-white/10 bg-white/5 text-zinc-400 hover:text-white'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" />
          Niveles ({ranking.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('economy')}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            tab === 'economy'
              ? 'bg-rose-500 text-white'
              : 'border border-white/10 bg-white/5 text-zinc-400 hover:text-white'
          }`}
        >
          <Coins className="h-3.5 w-3.5" />
          Economía ({economy.length})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
          Cargando clasificación…
        </div>
      ) : tab === 'rank' ? (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121217]">
          {ranking.length === 0 ? (
            <p className="p-8 text-center text-xs text-zinc-500">Todavía no hay datos de niveles en este servidor.</p>
          ) : (
            ranking.map((row, idx) => {
              const avatar = safeImageUrl(row.avatarUrl)
              return (
                <div
                  key={row.userId}
                  className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-3.5 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 text-sm font-bold ${idx < 3 ? 'text-rose-400' : 'text-zinc-500'}`}>
                      #{idx + 1}
                    </span>
                    {avatar ? (
                      <img src={avatar} alt={row.name} className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-white">
                        {row.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <span className="text-sm font-semibold text-white">{row.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-300">
                      Nivel {row.level}
                    </span>
                    <p className="mt-1 text-[11px] text-zinc-400">{row.points.toLocaleString()} XP</p>
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#121217]">
          {economy.length === 0 ? (
            <p className="p-8 text-center text-xs text-zinc-500">Todavía no hay balances de economía en este servidor.</p>
          ) : (
            economy.map((row, idx) => {
              const avatar = safeImageUrl(row.avatarUrl)
              return (
                <div
                  key={row.userId}
                  className="flex items-center justify-between gap-3 border-b border-white/5 px-5 py-3.5 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 text-sm font-bold ${idx < 3 ? 'text-rose-400' : 'text-zinc-500'}`}>
                      #{idx + 1}
                    </span>
                    {avatar ? (
                      <img src={avatar} alt={row.name} className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-white">
                        {row.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <span className="text-sm font-semibold text-white">{row.name}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-white">{row.total.toLocaleString()} monedas</p>
                    <p className="text-[11px] text-zinc-400">
                      Efectivo: {row.coins.toLocaleString()} · Banco: {row.bank.toLocaleString()}
                    </p>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
