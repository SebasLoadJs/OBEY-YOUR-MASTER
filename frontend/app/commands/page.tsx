'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Copy, Search, Terminal } from 'lucide-react'
import { toast } from 'sonner'
import { PublicFooter, PublicNavbar } from '../../components/PublicChrome'
import { request } from '../../lib/api'

type CommandEntry = {
  name: string
  description: string
  category: string
  options?: Array<{ name: string; description: string; required?: boolean }>
}

export default function CommandsPage() {
  const [commands, setCommands] = useState<CommandEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Todas')
  const [copiedName, setCopiedName] = useState<string | null>(null)

  useEffect(() => {
    request<{ commands?: CommandEntry[] }>('/api/public/commands')
      .then((res) => setCommands(res.commands || []))
      .catch(() => setCommands([]))
      .finally(() => setLoading(false))
  }, [])

  const categories = useMemo(() => {
    const set = new Set<string>(['Todas'])
    for (const cmd of commands) set.add(cmd.category || 'General')
    return Array.from(set)
  }, [commands])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return commands.filter((cmd) => {
      if (category !== 'Todas' && cmd.category !== category) return false
      if (!q) return true
      return (
        cmd.name.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q)
      )
    })
  }, [commands, category, query])

  const copyCommand = (name: string) => {
    const text = `/${name}`
    navigator.clipboard?.writeText(text).catch(() => null)
    setCopiedName(name)
    toast.success(`Copiado ${text}`)
    setTimeout(() => setCopiedName((cur) => (cur === name ? null : cur)), 1400)
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0c] text-zinc-100">
      <PublicNavbar active="commands" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-20 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Catálogo de Comandos</h1>
              <p className="text-xs text-zinc-400">
                {commands.length} comandos slash activos · Haz clic en cualquiera para copiarlo
              </p>
            </div>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
            Mostrando <strong className="text-white">{filtered.length}</strong> resultados
          </span>
        </motion.div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-[#14141a] px-3.5 py-2.5 transition focus-within:border-rose-500/40">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar comando, categoría o descripción…"
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = category === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active ? 'text-white' : 'border border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="commands-category-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-rose-500 shadow-sm shadow-rose-500/30"
                  />
                ) : null}
                <span className="relative z-10">{cat}</span>
              </button>
            )
          })}
        </div>

        {loading ? (
          <p className="mt-10 text-sm text-zinc-400">Cargando comandos…</p>
        ) : filtered.length === 0 ? (
          <p className="mt-10 text-sm text-zinc-500">No hay comandos que coincidan con tu búsqueda.</p>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {filtered.map((cmd, idx) => (
              <motion.button
                key={cmd.name}
                type="button"
                onClick={() => copyCommand(cmd.name)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.015, 0.25) }}
                whileHover={{ y: -2 }}
                className="group rounded-xl border border-white/10 bg-[#121217] p-4 text-left transition hover:border-rose-500/30 hover:bg-[#15151c]"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-sm font-bold text-rose-400">/{cmd.name}</code>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-zinc-400">
                      {cmd.category}
                    </span>
                    <span className="text-zinc-500 transition group-hover:text-zinc-200">
                      {copiedName === cmd.name ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {cmd.description || 'Sin descripción.'}
                </p>
                {cmd.options && cmd.options.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cmd.options.slice(0, 4).map((opt) => (
                      <span
                        key={opt.name}
                        className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                      >
                        {opt.required ? `<${opt.name}>` : `[${opt.name}]`}
                      </span>
                    ))}
                  </div>
                ) : null}
              </motion.button>
            ))}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  )
}
