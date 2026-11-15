'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronsUpDown, Search, Users } from 'lucide-react'
import { safeImageUrl } from '../lib/api'
import type { GuildSummary } from '../lib/types'

function GuildAvatar({
  guild,
  sizeClass = 'h-8 w-8 text-xs',
}: {
  guild: GuildSummary
  sizeClass?: string
}) {
  const icon = safeImageUrl(guild.iconUrl)
  const initials = guild.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'OB'

  if (icon) {
    return (
      <img
        src={icon}
        alt={guild.name}
        className={`${sizeClass} shrink-0 rounded-xl object-cover ring-1 ring-white/15`}
      />
    )
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500/25 via-rose-500/10 to-white/5 font-bold text-rose-200 ring-1 ring-white/15`}
    >
      {initials}
    </div>
  )
}

export function GuildSwitcher({
  guilds,
  activeGuild,
  onSelect,
  subtitle,
  collapsed = false,
  compact = false,
  align = 'left',
}: {
  guilds: GuildSummary[]
  activeGuild: GuildSummary
  onSelect: (guildId: string) => void
  subtitle?: ReactNode
  collapsed?: boolean
  compact?: boolean
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) setSearch('')
  }, [open])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return guilds
    return guilds.filter((g) => g.name.toLowerCase().includes(q))
  }, [guilds, search])

  return (
    <div ref={rootRef} className="relative">
      {collapsed ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={`Servidor: ${activeGuild.name}`}
          aria-label="Cambiar de servidor"
          aria-expanded={open}
          className="flex h-11 w-full items-center justify-center rounded-xl border border-white/10 bg-[#0b0b0e] p-1.5 transition hover:border-rose-500/40 hover:bg-[#121217]"
        >
          <GuildAvatar guild={activeGuild} sizeClass="h-8 w-8 text-xs" />
        </button>
      ) : compact ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Cambiar de servidor"
          aria-expanded={open}
          className={`flex max-w-[185px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
            open
              ? 'border-rose-500/50 bg-[#111116] shadow-lg shadow-rose-500/10'
              : 'border-white/10 bg-[#0b0b0e] hover:border-white/20 hover:bg-[#121217]'
          }`}
        >
          <GuildAvatar guild={activeGuild} sizeClass="h-6 w-6 text-[10px]" />
          <span className="truncate text-xs font-semibold text-white">{activeGuild.name}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Cambiar de servidor"
          aria-expanded={open}
          className={`group flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition ${
            open
              ? 'border-rose-500/50 bg-[#111116] shadow-lg shadow-rose-500/10'
              : 'border-white/10 bg-[#0b0b0e] hover:border-white/20 hover:bg-[#121217]'
          }`}
        >
          <GuildAvatar guild={activeGuild} sizeClass="h-8 w-8 text-xs" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{activeGuild.name}</div>
            {subtitle ? (
              <div className="mt-0.5 truncate text-[11px] text-zinc-400">{subtitle}</div>
            ) : activeGuild.memberCount !== null ? (
              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-400">
                <Users className="h-3 w-3 text-rose-400/80" />
                <span>{activeGuild.memberCount.toLocaleString()} miembros</span>
              </div>
            ) : (
              <div className="mt-0.5 text-[11px] text-zinc-500">{guilds.length} servidores</div>
            )}
          </div>
          <ChevronsUpDown
            className={`h-4 w-4 shrink-0 transition ${
              open ? 'text-rose-400' : 'text-zinc-500 group-hover:text-zinc-300'
            }`}
          />
        </button>
      )}

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className={`absolute z-50 mt-2 overflow-hidden rounded-2xl border border-white/15 bg-[#060608]/98 shadow-2xl shadow-black/95 backdrop-blur-xl ${
              collapsed
                ? 'left-full top-0 ml-2 mt-0 w-64'
                : compact
                  ? `${align === 'right' ? 'right-0' : 'left-0'} w-64`
                  : 'left-0 right-0 min-w-[232px]'
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Cambiar servidor
              </span>
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                {guilds.length}
              </span>
            </div>

            {guilds.length > 4 ? (
              <div className="border-b border-white/10 p-2">
                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 focus-within:border-rose-500/50">
                  <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar servidor…"
                    autoFocus
                    className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div className="max-h-64 space-y-1 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-zinc-500">Sin coincidencias</p>
              ) : (
                filtered.map((guild) => {
                  const selected = guild.id === activeGuild.id
                  return (
                    <button
                      key={guild.id}
                      type="button"
                      onClick={() => {
                        onSelect(guild.id)
                        setOpen(false)
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                        selected
                          ? 'bg-rose-500/15 text-white ring-1 ring-rose-500/35'
                          : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <GuildAvatar guild={guild} sizeClass="h-7 w-7 text-[11px]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">{guild.name}</div>
                        {guild.memberCount !== null ? (
                          <div className="text-[10px] text-zinc-500">
                            {guild.memberCount.toLocaleString()} miembros
                          </div>
                        ) : null}
                      </div>
                      {selected ? <Check className="h-3.5 w-3.5 shrink-0 text-rose-400" /> : null}
                    </button>
                  )
                })
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
