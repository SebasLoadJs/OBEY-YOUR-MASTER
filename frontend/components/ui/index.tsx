'use client'

import React from 'react'
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'

export type ButtonVariant = 'primary' | 'gold' | 'discord' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export function Button({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}) {
  return (
    <button
      type={type}
      className={`ph-btn ph-btn-${variant} ph-btn-${size}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  variant?: ButtonVariant
  size?: ButtonSize
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`ph-icon-btn ph-btn-${variant} ph-icon-btn-${size}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function StatusBadge({
  tone = 'neutral',
  dot = false,
  icon,
  children,
}: {
  tone?: 'live' | 'cobalt' | 'gold' | 'danger' | 'neutral'
  dot?: boolean
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <span className={`ph-badge ph-badge-${tone}`}>
      {dot ? <span className={`ph-dot ph-dot-${tone}`} aria-hidden="true" /> : null}
      {icon}
      <span>{children}</span>
    </span>
  )
}

export function SwitchControl({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id?: string
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  const labelId = id ? `${id}-label` : undefined
  return (
    <div className="ph-switch-row">
      <div className="ph-switch-copy">
        <strong id={labelId}>{label}</strong>
        {description ? <span>{description}</span> : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-label={labelId ? undefined : label}
        disabled={disabled}
        className={`ph-switch${checked ? ' on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="ph-switch-thumb" aria-hidden="true" />
      </button>
    </div>
  )
}

export function SliderControl({
  label,
  value,
  max,
  step = 1000,
  disabled,
  valueText,
  onSeek,
  className = '',
}: {
  label: string
  value: number
  max: number
  step?: number
  disabled?: boolean
  valueText?: string
  onSeek: (nextValue: number) => void
  className?: string
}) {
  const safeMax = Math.max(1, max)
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100))

  function handlePointer(e: React.MouseEvent<HTMLDivElement>) {
    if (disabled) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    onSeek(Math.round(ratio * safeMax))
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onSeek(Math.min(safeMax, value + step))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onSeek(Math.max(0, value - step))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onSeek(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      onSeek(safeMax)
    }
  }

  return (
    <div
      className={`ph-slider${disabled ? ' disabled' : ''}${className ? ` ${className}` : ''}`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(value)}
      aria-valuetext={valueText}
      aria-disabled={disabled}
      onClick={handlePointer}
      onKeyDown={handleKeyDown}
    >
      <div className="ph-slider-track">
        <div className="ph-slider-fill" style={{ width: `${pct}%` }}>
          <span className="ph-slider-thumb" aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

export function Skeleton({ width = '100%', height = 16, radius = 8 }: { width?: string | number; height?: number; radius?: number }) {
  return <span className="ph-skeleton" style={{ width, height, borderRadius: radius }} aria-hidden="true" />
}

export function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Reintentar',
  tone = 'danger',
}: {
  message: string
  onRetry?: () => void
  retryLabel?: string
  tone?: 'danger' | 'success'
}) {
  return (
    <div className={`ph-banner ph-banner-${tone}`} role="status">
      <div className="ph-banner-copy">
        {tone === 'success' ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertCircle size={16} aria-hidden="true" />}
        <span>{message}</span>
      </div>
      {onRetry ? (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RefreshCw size={13} aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon,
  jokerBadge,
  action,
}: {
  title: string
  description: string
  icon?: React.ReactNode
  jokerBadge?: string
  action?: React.ReactNode
}) {
  return (
    <div className="ph-empty">
      <div className="ph-empty-media" aria-hidden="true">
        {jokerBadge ? <img src={jokerBadge} alt="" width={44} height={44} /> : icon}
      </div>
      <strong>{title}</strong>
      <p>{description}</p>
      {action ? <div className="ph-empty-action">{action}</div> : null}
    </div>
  )
}

export function DiscordChannelSelect({
  id,
  label,
  value,
  channels,
  allowNone = true,
  noneLabel = 'Desactivado',
  onChange,
}: {
  id?: string
  label: string
  value: string
  channels: Array<{ id: string; name: string }>
  allowNone?: boolean
  noneLabel?: string
  onChange: (next: string) => void
}) {
  return (
    <label className="ph-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} className="ph-select" value={value} onChange={e => onChange(e.target.value)}>
        {allowNone ? <option value="">{noneLabel}</option> : null}
        {channels.map(ch => (
          <option key={ch.id} value={ch.id}>
            # {ch.name}
          </option>
        ))}
      </select>
    </label>
  )
}

export function DiscordRoleSelect({
  id,
  label,
  value,
  roles,
  allowNone = true,
  noneLabel = 'Sin rol asignado',
  onChange,
}: {
  id?: string
  label: string
  value: string
  roles: Array<{ id: string; name: string }>
  allowNone?: boolean
  noneLabel?: string
  onChange: (next: string) => void
}) {
  return (
    <label className="ph-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} className="ph-select" value={value} onChange={e => onChange(e.target.value)}>
        {allowNone ? <option value="">{noneLabel}</option> : null}
        {roles.map(role => (
          <option key={role.id} value={role.id}>
            @ {role.name}
          </option>
        ))}
      </select>
    </label>
  )
}
