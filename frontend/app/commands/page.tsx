'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronUp, Copy, Search, SlidersHorizontal, Terminal } from 'lucide-react'
import { PublicShell } from '../../components/public-shell'
import { Button, EmptyState, ErrorBanner, IconButton, Skeleton, StatusBadge } from '../../components/ui'
import { useI18n } from '../../lib/i18n'

type CommandOption = { name: string; description: string; type: number; required?: boolean }
type CommandItem = { name: string; description: string; category: string; options: CommandOption[] }

const OPTION_TYPE_ES: Record<number, string> = {
  3: 'texto',
  4: 'entero',
  5: 'booleano',
  6: 'usuario',
  7: 'canal',
  8: 'rol',
  10: 'número',
}

const OPTION_TYPE_EN: Record<number, string> = {
  3: 'string',
  4: 'integer',
  5: 'boolean',
  6: 'user',
  7: 'channel',
  8: 'role',
  10: 'number',
}

export default function CommandsPage() {
  const { locale, t } = useI18n()
  const [commands, setCommands] = useState<CommandItem[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [onlyWithOptions, setOnlyWithOptions] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const loadCommands = useCallback(() => {
    setLoading(true)
    setFetchError(false)
    fetch('/api/public/commands')
      .then(r => {
        if (!r.ok) throw new Error('commands_failed')
        return r.json()
      })
      .then(data => {
        setCommands(Array.isArray(data.commands) ? data.commands : [])
      })
      .catch(() => {
        setFetchError(true)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadCommands()
  }, [loadCommands])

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
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], locale))
  }, [commands, locale])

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
      toast.success(`${locale === 'en' ? 'Copied' : 'Copiado'}: ${syntax}`)
      setTimeout(() => setCopied(current => (current === cmd.name ? null : current)), 1500)
    } catch {
      // Clipboard API unavailable
    }
  }

  const optTypes = locale === 'en' ? OPTION_TYPE_EN : OPTION_TYPE_ES

  return (
    <PublicShell active="commands">
      <main className="obey-container obey-aura-bg" style={{ paddingTop: 40, paddingBottom: 72 }}>
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          style={{ display: 'grid', gap: 12, marginBottom: 24, position: 'relative', zIndex: 1 }}
        >
          <StatusBadge tone="cobalt" icon={<Terminal size={12} aria-hidden="true" />}>
            {locale === 'en' ? 'Official Slash Command Reference' : 'Referencia oficial de comandos slash'}
          </StatusBadge>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h1 style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', letterSpacing: '-0.03em', margin: 0 }}>
                {locale === 'en' ? 'Command Catalog' : 'Catálogo de comandos'}
              </h1>
              <p style={{ color: 'var(--muted)', marginTop: 6, marginBottom: 0 }}>
                {locale === 'en'
                  ? `Explore ${commands.length} live slash commands with options and types.`
                  : `Explora ${commands.length} comandos disponibles con sus subcomandos y parámetros.`}
              </p>
            </div>
            <span className="ph-mono" style={{ fontSize: 13, color: 'var(--muted)' }}>
              {locale === 'en' ? `Showing ${filtered.length} of ${commands.length}` : `Mostrando ${filtered.length} de ${commands.length}`}
            </span>
          </div>
        </motion.header>

        {fetchError ? (
          <div style={{ marginBottom: 18 }}>
            <ErrorBanner
              message={locale === 'en' ? 'Could not fetch live commands from bot API.' : 'No pude cargar el catálogo de comandos desde el bot.'}
              onRetry={loadCommands}
              retryLabel={t('state.retry')}
            />
          </div>
        ) : null}

        <section className="obey-card" style={{ padding: 18, marginBottom: 22, display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <label
              style={{
                flex: '1 1 280px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 14px',
                borderRadius: 10,
                background: 'var(--bg)',
                border: '1px solid var(--border-strong)',
              }}
            >
              <Search size={16} aria-hidden="true" style={{ color: 'var(--muted)', flex: 'none' }} />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={locale === 'en' ? 'Search command, option or category… (/)' : 'Buscar comando, parámetro o categoría… (pulsa /)'}
                aria-label={locale === 'en' ? 'Search commands' : 'Buscar comandos'}
                style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)' }}
              />
            </label>

            <Button
              variant={onlyWithOptions ? 'primary' : 'secondary'}
              onClick={() => setOnlyWithOptions(v => !v)}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              {locale === 'en' ? 'With options' : 'Con parámetros'}
            </Button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, minHeight: 74, alignContent: 'flex-start' }}>
            <button
              type="button"
              onClick={() => setCategory('all')}
              className="studio-chip-btn"
              style={category === 'all' ? { borderColor: 'var(--border-cobalt)', background: 'rgba(37,99,235,0.18)', color: '#fff' } : undefined}
            >
              {locale === 'en' ? 'All' : 'Todos'} ({commands.length})
            </button>
            {loading
              ? Array.from({ length: 8 }).map((_, idx) => <Skeleton key={idx} width={96} height={30} radius={999} />)
              : categoryCounts.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className="studio-chip-btn"
                    style={category === cat ? { borderColor: 'var(--border-cobalt)', background: 'rgba(37,99,235,0.18)', color: '#fff' } : undefined}
                  >
                    {cat} ({count})
                  </button>
                ))}
          </div>
        </section>

        {loading ? (
          <div className="obey-commands-grid" style={{ minHeight: 760 }}>
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="obey-card" style={{ padding: 18, display: 'grid', gap: 10 }}>
                <Skeleton width="52%" height={18} />
                <Skeleton width="100%" height={14} />
                <Skeleton width="76%" height={14} />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            jokerBadge="/brand/badges/obey_badge_star.png"
            title={locale === 'en' ? 'No matching commands' : 'Sin comandos que coincidan'}
            description={
              locale === 'en'
                ? 'Try clearing your filters or searching by keyword.'
                : 'Prueba limpiando los filtros activos o usando otro término.'
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('')
                  setCategory('all')
                  setOnlyWithOptions(false)
                }}
              >
                {locale === 'en' ? 'Clear filters' : 'Limpiar filtros'}
              </Button>
            }
          />
        ) : (
          <div className="obey-commands-grid">
            {filtered.map(cmd => {
              const isOpen = expanded === cmd.name
              return (
                <article
                  key={cmd.name}
                  className="obey-card"
                  style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <code className="ph-mono" style={{ fontSize: 15, fontWeight: 700, color: '#fff', wordBreak: 'break-word' }}>
                      /{cmd.name}
                    </code>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
                      <span style={{ fontSize: 11.5, padding: '2px 8px', borderRadius: 999, background: 'var(--raised)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
                        {cmd.category || 'General'}
                      </span>
                      <IconButton
                        size="sm"
                        variant="secondary"
                        label={`${locale === 'en' ? 'Copy' : 'Copiar'} /${cmd.name}`}
                        onClick={() => copyCommand(cmd)}
                      >
                        {copied === cmd.name ? <Check size={13} aria-hidden="true" style={{ color: 'var(--success)' }} /> : <Copy size={13} aria-hidden="true" />}
                      </IconButton>
                    </div>
                  </div>

                  <p style={{ color: 'var(--muted)', fontSize: 13.8, lineHeight: 1.55, margin: 0 }}>
                    {cmd.description || (locale === 'en' ? 'Available on Discord.' : 'Comando disponible en Discord.')}
                  </p>

                  {cmd.options.length > 0 ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        {cmd.options.slice(0, 5).map(opt => (
                          <span
                            key={opt.name}
                            className="ph-mono"
                            style={{
                              fontSize: 11.5,
                              padding: '3px 8px',
                              borderRadius: 6,
                              background: 'var(--bg)',
                              border: '1px solid var(--border)',
                              color: opt.required ? '#fff' : 'var(--muted)',
                            }}
                          >
                            {opt.name}
                            {opt.required ? <span style={{ color: 'var(--gold)' }}>*</span> : null}
                          </span>
                        ))}
                        {cmd.options.length > 5 ? (
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>+{cmd.options.length - 5}</span>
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
                          cursor: 'pointer',
                        }}
                      >
                        {isOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                        {isOpen
                          ? locale === 'en'
                            ? 'Hide options'
                            : 'Ocultar parámetros'
                          : locale === 'en'
                            ? `View options (${cmd.options.length})`
                            : `Ver detalles (${cmd.options.length})`}
                      </button>

                      {isOpen ? (
                        <div style={{ display: 'grid', gap: 7, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                          {cmd.options.map(opt => (
                            <div
                              key={opt.name}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: 'var(--bg)',
                                border: '1px solid var(--border)',
                                display: 'grid',
                                gap: 3,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                <code className="ph-mono" style={{ fontSize: 12.5, color: '#fff' }}>
                                  {opt.name}
                                  {opt.required ? <span style={{ color: 'var(--gold)' }}> *</span> : null}
                                </code>
                                <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                                  {optTypes[opt.type] || 'option'}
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
                </article>
              )
            })}
          </div>
        )}
      </main>
    </PublicShell>
  )
}
