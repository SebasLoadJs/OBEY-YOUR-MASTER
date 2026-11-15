'use client'

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Search } from 'lucide-react'

export type CustomSelectOption = {
  value: string
  label: string
  subtitle?: string
  badge?: string
  badgeClassName?: string
  dotColor?: string
  icon?: ReactNode
  triggerIcon?: ReactNode
  disabled?: boolean
}

type Props = {
  value: string
  onChange: (value: string) => void
  options: CustomSelectOption[]
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
  searchable?: boolean | 'auto'
  searchPlaceholder?: string
  variant?: 'default' | 'compact' | 'pill'
  align?: 'left' | 'right'
  className?: string
  menuClassName?: string
  leadingIcon?: ReactNode
  iconOnly?: boolean
  emptyMessage?: string
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Selecciona una opción…',
  disabled = false,
  ariaLabel,
  searchable = 'auto',
  searchPlaceholder = 'Buscar opción…',
  variant = 'default',
  align = 'left',
  className = '',
  menuClassName = '',
  leadingIcon,
  iconOnly = false,
  emptyMessage = 'Sin coincidencias.',
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  )

  const showSearch = searchable === true || (searchable === 'auto' && options.length > 6)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q))
    )
  }, [options, query])

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    if (showSearch) {
      requestAnimationFrame(() => searchRef.current?.focus())
    }
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, showSearch])

  const triggerClasses =
    variant === 'pill'
      ? 'inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b0b0e] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-white/25 hover:bg-[#131318]'
      : variant === 'compact'
        ? 'flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0b0e] px-3 py-1.5 text-xs text-white hover:border-white/20'
        : 'flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0b0b0e] px-3.5 py-2.5 text-sm text-white hover:border-white/20'

  return (
    <div ref={rootRef} className={`relative ${variant === 'pill' ? 'inline-block' : 'w-full'} ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        title={selected ? selected.label : placeholder}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`${triggerClasses} transition focus:border-rose-500/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          open ? 'border-rose-500/50 ring-2 ring-rose-500/15' : ''
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
          {selected?.triggerIcon || selected?.icon || leadingIcon ? (
            <span className="shrink-0 text-zinc-400">
              {selected?.triggerIcon || selected?.icon || leadingIcon}
            </span>
          ) : null}
          {selected?.dotColor ? (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: selected.dotColor }}
            />
          ) : null}
          {!iconOnly ? (
            <span className={`truncate ${selected ? 'text-white' : 'text-zinc-400'}`}>
              {selected ? selected.label : placeholder}
            </span>
          ) : null}
          {selected?.badge ? (
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                selected.badgeClassName || 'bg-white/10 text-zinc-300'
              }`}
            >
              {selected.badge}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-200 ${
            open ? 'rotate-180 text-rose-400' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            role="listbox"
            className={`absolute top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-white/15 bg-[#060608]/98 shadow-2xl shadow-black/95 backdrop-blur-xl ${
              align === 'right' ? 'right-0' : 'left-0'
            } ${variant === 'pill' ? 'min-w-[230px]' : 'w-full min-w-[220px]'} ${menuClassName}`}
          >
            {showSearch ? (
              <div className="border-b border-white/10 p-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-lg border border-white/10 bg-black/40 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-rose-500/40 focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div className="max-h-64 overflow-y-auto p-1.5">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-zinc-500">{emptyMessage}</p>
              ) : (
                filtered.map((opt) => {
                  const active = opt.value === value
                  return (
                    <button
                      key={opt.value || '__empty__'}
                      type="button"
                      role="option"
                      aria-selected={active}
                      disabled={opt.disabled}
                      onClick={() => {
                        onChange(opt.value)
                        setOpen(false)
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                        opt.disabled
                          ? 'cursor-not-allowed opacity-45'
                          : active
                            ? 'bg-rose-500/15 text-white ring-1 ring-rose-500/35'
                            : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      {opt.icon ? <span className="shrink-0 text-zinc-400">{opt.icon}</span> : null}
                      {opt.dotColor ? (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold">{opt.label}</span>
                          {opt.badge ? (
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                                opt.badgeClassName || 'bg-white/10 text-zinc-300'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          ) : null}
                        </div>
                        {opt.subtitle ? (
                          <p className="mt-0.5 truncate text-[11px] text-zinc-500">{opt.subtitle}</p>
                        ) : null}
                      </div>
                      {active ? <Check className="h-3.5 w-3.5 shrink-0 text-rose-400" /> : null}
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
