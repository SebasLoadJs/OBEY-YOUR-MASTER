'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, Terminal, Sparkles, Activity, ExternalLink } from 'lucide-react'

type CommandOption = { name: string; description: string; type: number }
type CommandItem = { name: string; description: string; category: string; options: CommandOption[] }
type FeaturesPayload = {
  billing?: { enabled: boolean; showOnWeb: boolean; defaultTier: string }
  topgg?: { enabled: boolean; showOnWeb: boolean; voteUrl: string }
}

export default function CommandsPage() {
  const [commands, setCommands] = useState<CommandItem[]>([])
  const [features, setFeatures] = useState<FeaturesPayload>({})
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([
      fetch('/api/public/commands').then(r => (r.ok ? r.json() : { commands: [] })),
      fetch('/api/public/features').then(r => (r.ok ? r.json() : {})),
    ])
      .then(([cmdData, featData]) => {
        if (!active) return
        setCommands(Array.isArray(cmdData.commands) ? cmdData.commands : [])
        setFeatures(featData || {})
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(() => {
    const set = new Set(commands.map(c => c.category || 'general'))
    return ['all', ...Array.from(set).sort()]
  }, [commands])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return commands.filter(cmd => {
      const catOk = category === 'all' || (cmd.category || 'general') === category
      const textOk =
        !q ||
        cmd.name.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.options.some(o => o.name.toLowerCase().includes(q))
      return catOk && textOk
    })
  }, [commands, category, query])

  return (
    <main style={{ minHeight: '100vh', padding: '32px 20px', maxWidth: 1120, margin: '0 auto' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px', borderRadius: 999, background: 'rgba(152,163,255,0.12)', color: 'var(--accent)', fontSize: 13, marginBottom: 10 }}>
            <Sparkles size={14} /> Documentación de comandos
          </div>
          <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>OBEY YOUR MASTER · Comandos</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--muted)' }}>
            Explora todos los comandos slash activos ({commands.length} disponibles).
          </p>
        </div>

        <nav style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Link href="/status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: 14 }}>
            <Activity size={16} /> Estado
          </Link>
          {features.topgg?.showOnWeb && features.topgg?.voteUrl ? (
            <a href={features.topgg.voteUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, background: 'var(--action)', color: '#fff', fontSize: 14, fontWeight: 600 }}>
              Votar en Top.gg <ExternalLink size={14} />
            </a>
          ) : null}
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 14px', borderRadius: 10, background: 'var(--raised)', border: '1px solid var(--border)', fontSize: 14 }}>
            Panel
          </Link>
        </nav>
      </header>

      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <label style={{ flex: '1 1 280px', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <Search size={18} style={{ color: 'var(--muted)' }} />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Buscar comando o subcomando..."
            style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)' }}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: category === cat ? 'var(--action)' : 'var(--surface)',
                color: category === cat ? '#fff' : 'var(--muted)',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {cat === 'all' ? 'Todos' : cat}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)' }}>
          Cargando catálogo de comandos...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)' }}>
          No se encontraron comandos con ese filtro.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 14 }}>
          {filtered.map(cmd => (
            <article key={cmd.name} style={{ padding: 18, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 16, color: 'var(--accent)' }}>
                  <Terminal size={15} /> /{cmd.name}
                </span>
                <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, background: 'var(--raised)', color: 'var(--muted)' }}>
                  {cmd.category || 'general'}
                </span>
              </div>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>{cmd.description || 'Sin descripción.'}</p>
              {cmd.options.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {cmd.options.slice(0, 6).map(opt => (
                    <span key={opt.name} style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                      {opt.name}
                    </span>
                  ))}
                  {cmd.options.length > 6 ? (
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>+{cmd.options.length - 6} más</span>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
