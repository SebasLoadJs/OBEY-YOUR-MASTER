'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Command, Hash, Layers, Search, Server, Sparkles } from 'lucide-react'
import type { Guild } from '../lib/player-state'
import { useI18n } from '../lib/i18n'

export interface PaletteItem {
  id: string
  group: 'views' | 'servers' | 'actions'
  title: string
  subtitle?: string
  shortcut?: string
  onSelect: () => void
}

export function CommandPalette({
  open,
  onClose,
  guilds,
  activeGuildId,
  items,
  onSelectGuild,
}: {
  open: boolean
  onClose: () => void
  guilds: Guild[]
  activeGuildId: string
  items: PaletteItem[]
  onSelectGuild: (guildId: string) => void
}) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setCursor(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const entries = useMemo<PaletteItem[]>(() => {
    const guildEntries: PaletteItem[] = guilds.map(g => ({
      id: `guild:${g.id}`,
      group: 'servers',
      title: g.name,
      subtitle: g.id === activeGuildId ? 'Servidor activo' : `${g.memberCount ?? 0} miembros`,
      onSelect: () => onSelectGuild(g.id),
    }))
    const all = [...items, ...guildEntries]
    const needle = query.trim().toLowerCase()
    if (!needle) return all
    return all.filter(item =>
      `${item.title} ${item.subtitle || ''}`.toLowerCase().includes(needle)
    )
  }, [guilds, activeGuildId, items, query, onSelectGuild])

  useEffect(() => {
    if (cursor >= entries.length) setCursor(0)
  }, [entries.length, cursor])

  if (!open) return null

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor(c => (entries.length ? (c + 1) % entries.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor(c => (entries.length ? (c - 1 + entries.length) % entries.length : 0))
    } else if (e.key === 'Enter' && entries[cursor]) {
      e.preventDefault()
      entries[cursor].onSelect()
      onClose()
    }
  }

  return (
    <div
      className="ph-cmdk-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('cmdk.open')}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
      onKeyDown={handleKeyDown}
    >
      <div className="ph-cmdk-modal">
        <div className="ph-cmdk-search">
          <Search size={16} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('cmdk.placeholder')}
            aria-label={t('cmdk.placeholder')}
          />
          <kbd className="ph-kbd">ESC</kbd>
        </div>

        <div className="ph-cmdk-list" role="listbox">
          {entries.length === 0 ? (
            <div className="ph-cmdk-empty">{t('cmdk.empty')}</div>
          ) : (
            entries.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === cursor}
                className={`ph-cmdk-item${idx === cursor ? ' active' : ''}`}
                onMouseEnter={() => setCursor(idx)}
                onClick={() => { item.onSelect(); onClose() }}
              >
                <span className="ph-cmdk-ico" aria-hidden="true">
                  {item.group === 'servers' ? <Server size={14} /> : item.group === 'actions' ? <Sparkles size={14} /> : item.id.includes('music') ? <Command size={14} /> : item.id.includes('builder') ? <Layers size={14} /> : <Hash size={14} />}
                </span>
                <span className="ph-cmdk-copy">
                  <strong>{item.title}</strong>
                  {item.subtitle ? <small>{item.subtitle}</small> : null}
                </span>
                {item.shortcut ? <kbd className="ph-kbd">{item.shortcut}</kbd> : null}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
