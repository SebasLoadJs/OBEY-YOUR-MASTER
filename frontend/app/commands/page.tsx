'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronUp, Copy, Search, SlidersHorizontal, Terminal } from 'lucide-react'
import { PublicShell } from '../../components/public-shell'

type CommandOption = { name: string; description: string; type: number; required?: boolean }
type CommandItem = { name: string; description: string; category: string; options: CommandOption[] }

const OPTION_TYPE_LABELS: Record<number, string> = {
  3: 'texto',
  4: 'entero',
  5: 'booleano',
  6: 'usuario',
  7: 'canal',
  8: 'rol',
  10: 'número',
}

export default function CommandsPage() {
  const [commands, setCommands] = useState<CommandItem[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [onlyWithOptions, setOnlyWithOptions] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    fetch('/api/public/commands')
      .then(r => (r.ok ? r.json() : { commands: [] }))
      .then(data => {
        if (!active) return
        setCommands(Array.isArray(data.commands) ? data.commands : [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of commands) {
      const cat = c.category || 'General'
      counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'es'))
  }, [commands])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return commands.filter(cmd => {
      const catOk = category === 'all' || (cmd.category || 'General') === category
      const optsOk = !onlyWithOptions || cmd.options.length > 0
      const textOk =
        !q ||
        cmd.name.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q) ||
        cmd.options.some(
          o => o.name.toLowerCase().includes(q) || (o.description && o.description.toLowerCase().includes(q))
        )
      return catOk && optsOk && textOk
    })
  }, [commands, category, query, onlyWithOptions])

  const copyCommand = async (cmd: CommandItem) => {
    const syntax = '/' + cmd.name + (cmd.options.length ? ' ' + cmd.options.map(o => `<${o.name}>`).join(' ') : '')
    try {
      await navigator.clipboard.writeText(syntax)
      setCopied(cmd.name)
      toast.success(`Copiado: ${syntax}`)
      setTimeout(() => setCopied(current => (current === cmd.name ? null : current)), 1500)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <PublicShell active="commands">
      <main className="obey-container obey-aura-bg" style={{ paddingTop: 40, paddingBottom: 72 }}>
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          style={{ display: 'grid', gap: 12, marginBottom: 28, position: 'relative', zIndex: 1 }}
        >
          <span className="obey-pill obey-pill-signal" style={{ width: 'fit-content' }}>
            <Terminal size={13} />
            Referencia oficial de comandos slash
          </span>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', letterSpacing: '-0.03em' }}>
                Catálogo de comandos
              </h1>
              <p style={{ color: 'var(--muted)', marginTop: 6 }}>
                Explora {commands.length} comandos disponibles con sus subcomandos, parámetros y tipos exactos.
              </p>
            </div>
            <span className="obey-mono" style={{ fontSize: 13, color: 'var(--muted)' }}>
              Mostrando {filtered.length} de {commands.length}
            </span>
          </div>
        </motion.header>

        <section className="obey-card" style={{ padding: 18, marginBottom: 22, display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <label
              style={{
                flex: '1 1 280px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--raised)',
                border: '1px solid var(--border)',
              }}
            >
              <Search size={17} style={{ color: 'var(--muted)', flex: 'none' }} />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Buscar comando, subcomando o parámetro... (pulsa /)"
                style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)' }}
              />
            </label>

            <button
              type="button"
              className="obey-btn"
              onClick={() => setOnlyWithOptions(v => !v)}
              style={{
                borderColor: onlyWithOptions ? 'rgba(255,59,78,0.45)' : 'var(--border)',
                color: onlyWithOptions ? 'var(--text)' : 'var(--muted)',
              }}
            >
              <SlidersHorizontal size={15} />
              Con parámetros
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            <button
              type="button"
              onClick={() => setCategory('all')}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                border: '1px solid',
                borderColor: category === 'all' ? 'rgba(255,59,78,0.45)' : 'var(--border)',
                background: category === 'all' ? 'rgba(255,59,78,0.14)' : 'var(--raised)',
                color: category === 'all' ? '#fff' : 'var(--muted)',
              }}
            >
              Todos ({commands.length})
            </button>
            {categoryCounts.map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 500,
                  border: '1px solid',
                  borderColor: category === cat ? 'rgba(255,59,78,0.45)' : 'var(--border)',
                  background: category === cat ? 'rgba(255,59,78,0.14)' : 'var(--raised)',
                  color: category === cat ? '#fff' : 'var(--muted)',
                }}
              >
                {cat} ({count})
              </button>
            ))}
          </div>
        </section>

        {loading ? (
          <div className="obey-card" style={{ padding: 36, textAlign: 'center', color: 'var(--muted)' }}>
            Cargando catálogo desde el bot...
          </div>
        ) : filtered.length === 0 ? (
          <div className="obey-card" style={{ padding: 36, textAlign: 'center', display: 'grid', gap: 12, justifyItems: 'center' }}>
            <p style={{ color: 'var(--muted)' }}>No hay comandos que coincidan con tu búsqueda.</p>
            <button
              type="button"
              className="obey-btn"
              onClick={() => {
                setQuery('')
                setCategory('all')
                setOnlyWithOptions(false)
              }}
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="obey-commands-grid">
            {filtered.map(cmd => {
              const isOpen = expanded === cmd.name
              return (
                <motion.article
                  key={cmd.name}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.14 }}
                  className="obey-card"
                  style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <code className="obey-mono" style={{ fontSize: 15, fontWeight: 700, color: '#fff', wordBreak: 'break-word' }}>
                      /{cmd.name}
                    </code>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
                      <span style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, background: 'var(--raised)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
                        {cmd.category || 'General'}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCommand(cmd)}
                        aria-label={`Copiar /${cmd.name}`}
                        title="Copiar sintaxis"
                        style={{
                          width: 28,
                          height: 28,
                          display: 'grid',
                          placeItems: 'center',
                          borderRadius: 7,
                          border: '1px solid var(--border)',
                          background: 'var(--raised)',
                          color: copied === cmd.name ? 'var(--success)' : 'var(--muted)',
                        }}
                      >
                        {copied === cmd.name ? <Check size={13} /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>

                  <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.55 }}>
                    {cmd.description || 'Comando disponible en Discord.'}
                  </p>

                  {cmd.options.length > 0 ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        {cmd.options.slice(0, 5).map(opt => (
                          <span
                            key={opt.name}
                            className="obey-mono"
                            style={{
                              fontSize: 11.5,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: 'var(--raised)',
                              border: '1px solid var(--border)',
                              color: opt.required ? '#fff' : 'var(--muted)',
                            }}
                          >
                            {opt.name}
                            {opt.required ? <span style={{ color: 'var(--signal)' }}>*</span> : null}
                          </span>
                        ))}
                        {cmd.options.length > 5 ? (
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>+{cmd.options.length - 5} más</span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpanded(isOpen ? null : cmd.name)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          width: 'fit-content',
                          padding: 0,
                          background: 'none',
                          border: 0,
                          color: 'var(--accent)',
                          fontSize: 12.5,
                          fontWeight: 600,
                        }}
                      >
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        {isOpen ? 'Ocultar parámetros' : `Ver detalles (${cmd.options.length})`}
                      </button>

                      {isOpen ? (
                        <div style={{ display: 'grid', gap: 7, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                          {cmd.options.map(opt => (
                            <div
                              key={opt.name}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: 'var(--raised)',
                                border: '1px solid var(--border)',
                                display: 'grid',
                                gap: 3,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                <code className="obey-mono" style={{ fontSize: 12.5, color: '#fff' }}>
                                  {opt.name}
                                  {opt.required ? <span style={{ color: 'var(--signal)' }}> *</span> : null}
                                </code>
                                <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                                  {OPTION_TYPE_LABELS[opt.type] || 'opción'}
                                </span>
                              </div>
                              {opt.description ? (
                                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{opt.description}</span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </motion.article>
              )
            })}
          </div>
        )}
      </main>
    </PublicShell>
  )
}
