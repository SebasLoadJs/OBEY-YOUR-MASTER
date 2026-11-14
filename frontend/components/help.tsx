'use client'

import { useCallback, useEffect, useState } from 'react'
import { HelpCircle, RefreshCw, Search, Terminal } from 'lucide-react'
import { motion } from 'framer-motion'
import { request } from '../lib/api'
import type { Guild } from '../lib/player-state'

type HelpCommand = {
  name: string
  invocation: string
  category: string
  description: string
  aliases: string[]
  usable?: boolean
}

type HelpResponse = {
  prefix?: string
  categories?: string[]
  commands?: HelpCommand[]
  total?: number
}

export function HelpPanel({ guild }: { guild: Guild }) {
  const [data, setData] = useState<HelpResponse | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await request<HelpResponse>(`/api/help/${guild.id}`)
      setData(res)
    } catch {
      setError('No se pudo cargar la guía de comandos de este servidor.')
    } finally {
      setLoading(false)
    }
  }, [guild.id])

  useEffect(() => {
    load()
  }, [load])

  const commands = Array.isArray(data?.commands) ? data.commands : []
  const categories = Array.isArray(data?.categories)
    ? data.categories
    : Array.from(new Set(commands.map(c => c.category).filter(Boolean))).sort()

  const q = search.trim().toLowerCase()
  const filtered = commands.filter(cmd => {
    if (category && cmd.category !== category) return false
    if (!q) return true
    return (
      cmd.invocation.toLowerCase().includes(q) ||
      cmd.name.toLowerCase().includes(q) ||
      cmd.description.toLowerCase().includes(q) ||
      cmd.aliases.some(a => a.toLowerCase().includes(q))
    )
  })

  return (
    <section className="panel-card" aria-labelledby="help-panel-title">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div>
          <h2 id="help-panel-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <HelpCircle size={18} style={{ color: 'var(--signal)' }} />
            Comandos y ayuda de {guild.name}
          </h2>
          <p style={{ color: 'var(--muted)', fontSize: 13.5, marginTop: 4 }}>
            Prefijo activo en este servidor:{' '}
            <code className="obey-mono" style={{ padding: '2px 7px', borderRadius: 6, background: 'var(--raised)', color: '#fff' }}>
              {data?.prefix || '!'}
            </code>
          </p>
        </div>
        <button type="button" className="secondary" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} /> Actualizar
        </button>
      </div>

      <div style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input
            type="search"
            className="obey-field-input"
            style={{ paddingLeft: 36 }}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar comando, alias o descripción..."
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className={category === '' ? 'primary' : 'secondary'}
            style={{ minHeight: 34, padding: '5px 12px', fontSize: 12.5 }}
            onClick={() => setCategory('')}
          >
            Todas ({commands.length})
          </button>
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              className={category === cat ? 'primary' : 'secondary'}
              style={{ minHeight: 34, padding: '5px 12px', fontSize: 12.5 }}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {error ? <p role="alert" style={{ color: 'var(--signal)', fontSize: 14 }}>{error}</p> : null}

      {loading && !data ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="obey-skeleton" style={{ height: 96 }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)', background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
          No hay comandos que coincidan con "{search}".
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {filtered.slice(0, 60).map(cmd => (
            <motion.article
              key={`${cmd.category}:${cmd.invocation}`}
              whileHover={{ y: -2 }}
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <code className="obey-mono" style={{ fontSize: 13.5, fontWeight: 700, color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Terminal size={13} style={{ color: 'var(--signal)' }} />
                  {cmd.invocation}
                </code>
                <span style={{ fontSize: 11, color: 'var(--muted)', padding: '2px 8px', borderRadius: 999, background: 'var(--raised)' }}>
                  {cmd.category}
                </span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>{cmd.description || 'Comando disponible en Discord.'}</p>
            </motion.article>
          ))}
        </div>
      )}
    </section>
  )
}
