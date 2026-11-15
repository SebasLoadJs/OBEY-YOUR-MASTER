'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { Check, Palette } from 'lucide-react'

export const OBEY_INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#0d0d13] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 shadow-inner shadow-black/30 transition hover:border-white/20 focus:border-rose-500/60 focus:bg-[#111119] focus:outline-none focus:ring-2 focus:ring-rose-500/15 disabled:cursor-not-allowed disabled:opacity-50'

export const OBEY_TEXTAREA_CLASS =
  'w-full rounded-xl border border-white/10 bg-[#0d0d13] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 shadow-inner shadow-black/30 transition hover:border-white/20 focus:border-rose-500/60 focus:bg-[#111119] focus:outline-none focus:ring-2 focus:ring-rose-500/15 disabled:cursor-not-allowed disabled:opacity-50'

interface ObeySwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  ariaLabel?: string
  size?: 'sm' | 'md'
}

/** Accessible animated toggle switch aligned with OBEY panel styling. */
export function ObeySwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  size = 'md',
}: ObeySwitchProps) {
  const trackSize = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11'
  const thumbSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  const thumbShift = size === 'sm' ? 'translate-x-4' : 'translate-x-5'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d13] disabled:cursor-not-allowed disabled:opacity-45 ${trackSize} ${
        checked
          ? 'border-rose-400/50 bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
          : 'border-white/15 bg-white/10 hover:border-white/25 hover:bg-white/15'
      }`}
    >
      <span
        className={`pointer-events-none inline-block rounded-full bg-white shadow-sm transition-transform duration-200 ${thumbSize} ${
          checked ? thumbShift : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

const OBEY_COLOR_PRESETS = [
  '#f43f5e',
  '#e11d48',
  '#ec4899',
  '#8b5cf6',
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#22c55e',
  '#f59e0b',
  '#f97316',
  '#ffffff',
]

function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`
  }
  return null
}

interface ObeyColorPickerProps {
  value: string
  onChange: (hex: string) => void
  ariaLabel?: string
}

/** Custom dark-glass color selector with presets, hex editor, and optional native hue wheel. */
export function ObeyColorPicker({ value, onChange, ariaLabel }: ObeyColorPickerProps) {
  const [open, setOpen] = useState(false)
  const [hexDraft, setHexDraft] = useState(value)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const nativePickerRef = useRef<HTMLInputElement | null>(null)
  const inputId = useId()

  useEffect(() => {
    setHexDraft(value)
  }, [value])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const commitHex = (raw: string) => {
    setHexDraft(raw)
    const normalized = normalizeHex(raw)
    if (normalized) onChange(normalized)
  }

  return (
    <div ref={containerRef} className="relative mt-1.5">
      <button
        type="button"
        aria-label={ariaLabel || 'Seleccionar color'}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-[42px] w-full items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0d0d13] px-3 text-left text-sm text-white shadow-inner shadow-black/30 transition hover:border-white/20 focus:border-rose-500/60 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
      >
        <span className="flex items-center gap-2.5">
          <span
            className="h-5 w-5 shrink-0 rounded-lg border border-white/20 shadow-sm"
            style={{ backgroundColor: value }}
          />
          <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">{value}</span>
        </span>
        <Palette className="h-4 w-4 text-zinc-400" />
      </button>

      {open ? (
        <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-64 rounded-2xl border border-white/15 bg-[#12121a]/95 p-3 shadow-2xl shadow-black/70 backdrop-blur-xl">
          <div className="mb-2.5 grid grid-cols-6 gap-2">
            {OBEY_COLOR_PRESETS.map((preset) => {
              const active = preset.toLowerCase() === value.toLowerCase()
              return (
                <button
                  key={preset}
                  type="button"
                  title={preset}
                  onClick={() => {
                    onChange(preset)
                    setHexDraft(preset)
                    setOpen(false)
                  }}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                    active ? 'scale-105 border-white ring-2 ring-rose-500/60' : 'border-white/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset }}
                >
                  {active ? (
                    <Check
                      className={`h-3.5 w-3.5 ${
                        preset.toLowerCase() === '#ffffff' ? 'text-zinc-950' : 'text-white'
                      }`}
                    />
                  ) : null}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 border-t border-white/10 pt-2.5">
            <label htmlFor={inputId} className="sr-only">
              Código hexadecimal
            </label>
            <input
              id={inputId}
              type="text"
              value={hexDraft}
              maxLength={7}
              onChange={(e) => commitHex(e.target.value)}
              placeholder="#f43f5e"
              className="w-full rounded-lg border border-white/10 bg-[#0d0d13] px-2.5 py-1.5 font-mono text-xs uppercase text-white focus:border-rose-500/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => nativePickerRef.current?.click()}
              className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-white/10"
            >
              Personalizar
            </button>
            <input
              ref={nativePickerRef}
              type="color"
              value={normalizeHex(value) ?? '#f43f5e'}
              onChange={(e) => {
                onChange(e.target.value)
                setHexDraft(e.target.value)
              }}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
