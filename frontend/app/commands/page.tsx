'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Search, Terminal } from 'lucide-react'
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
      return cmd.name.toLowerCase().includes(q) || cmd.description.toLowerCase().includes(q)
    })
  }, [commands, category, query])

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </Link>
        <Link
          href="/panel"
          className="rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
        >
          Abrir Panel
        </Link>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20 pt-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Catálogo de Comandos</h1>
            <p className="text-xs text-zinc-400">{commands.length} comandos slash disponibles</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-[#14141a] px-3.5 py-2">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar comando o descripción…"
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                category === cat
                  ? 'bg-rose-500 text-white'
                  : 'border border-white/10 bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="mt-10 text-sm text-zinc-400">Cargando comandos…</p>
        ) : filtered.length === 0 ? (
          <p className="mt-10 text-sm text-zinc-500">No hay comandos que coincidan con tu búsqueda.</p>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {filtered.map((cmd) => (
              <div
                key={cmd.name}
                className="rounded-xl border border-white/10 bg-[#121217] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-sm font-bold text-rose-400">/{cmd.name}</code>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-zinc-400">
                    {cmd.category}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-300">{cmd.description || 'Sin descripción.'}</p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
