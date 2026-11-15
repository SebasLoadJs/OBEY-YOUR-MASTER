'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ExternalLink, MessageCircle, PlusCircle } from 'lucide-react'
import { safeImageUrl } from '../lib/api'
import { OBEY_LINKS, usePublicHealth } from '../lib/use-public-health'

export function GitHubIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

export function BotAvatar({
  size = 36,
  showPulse = false,
  className = '',
}: {
  size?: number
  showPulse?: boolean
  className?: string
}) {
  const { health } = usePublicHealth()
  const src = safeImageUrl(health?.avatarUrl) || '/wild-joker.png'
  const ready = Boolean(health?.ready)

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {src ? (
        <img
          src={src}
          alt={health?.botName || 'OBEY YOUR MASTER'}
          width={size}
          height={size}
          className="h-full w-full rounded-xl object-cover ring-1 ring-white/15 shadow-md shadow-rose-500/20"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 text-xs font-black text-white ring-1 ring-white/15 shadow-md shadow-rose-500/20">
          O
        </div>
      )}
      {showPulse ? (
        <span
          className={`absolute -bottom-0.5 -right-0.5 flex h-3 w-3 rounded-full ring-2 ring-[#0a0a0c] ${
            ready ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        >
          {ready ? (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          ) : null}
        </span>
      ) : null}
    </div>
  )
}

export function PublicNavbar({ active }: { active?: 'home' | 'commands' | 'status' | 'leaderboard' }) {
  const { health } = usePublicHealth()
  const supportUrl = health?.supportServer || OBEY_LINKS.supportServer
  const inviteUrl = health?.inviteUrl || OBEY_LINKS.invite
  const githubUrl = health?.githubUrl || OBEY_LINKS.github

  const navLinks = [
    { href: '/', label: 'Inicio', key: 'home' },
    { href: '/commands', label: 'Comandos', key: 'commands' },
    { href: '/status', label: 'Estado', key: 'status' },
    { href: '/leaderboard', label: 'Clasificación', key: 'leaderboard' },
  ] as const

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0a0c]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
        <Link href="/" className="group flex items-center gap-3">
          <motion.div whileHover={{ rotate: -4, scale: 1.05 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            <BotAvatar size={36} showPulse />
          </motion.div>
          <div>
            <span className="block text-lg font-extrabold tracking-tight text-white">
              OBEY<span className="text-rose-500">.</span>
            </span>
            <span className="hidden text-[10px] font-medium text-zinc-500 sm:block">
              {health?.ready ? `${health.guilds} servidores activos` : 'Bot & Estudio Musical'}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm md:flex">
          {navLinks.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={`transition ${
                active === item.key ? 'font-semibold text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={supportUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-zinc-400 transition hover:text-rose-300"
          >
            Soporte OBEY
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub SebasLoadJs"
            title="GitHub SebasLoadJs"
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition hover:border-white/25 hover:text-white sm:inline-flex"
          >
            <GitHubIcon className="h-4 w-4" />
          </a>
          <a
            href={inviteUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 sm:inline-flex"
          >
            <PlusCircle className="h-3.5 w-3.5 text-rose-400" />
            Invitar
          </a>
          <Link
            href="/panel?view=music"
            className="rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-rose-500/25 transition hover:bg-rose-400"
          >
            Abrir Panel
          </Link>
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  const { health } = usePublicHealth()
  const supportUrl = health?.supportServer || OBEY_LINKS.supportServer
  const inviteUrl = health?.inviteUrl || OBEY_LINKS.invite
  const githubUrl = health?.githubUrl || OBEY_LINKS.github

  return (
    <footer className="border-t border-white/10 bg-[#08080a] py-9">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-6 text-xs text-zinc-400">
        <div className="flex items-center gap-3">
          <BotAvatar size={30} />
          <div>
            <p className="font-semibold text-zinc-200">{health?.botName || 'OBEY YOUR MASTER'}</p>
            <p className="text-[11px] text-zinc-500">Bot de Discord, Moderación, Logs & Estudio Musical</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <Link href="/commands" className="transition hover:text-white">
            Comandos
          </Link>
          <Link href="/status" className="transition hover:text-white">
            Estado
          </Link>
          <Link href="/panel" className="transition hover:text-white">
            Panel
          </Link>
          <a
            href={supportUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-rose-300 transition hover:text-rose-200"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Servidor de Soporte (OBEY)
          </a>
          <a
            href={inviteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition hover:text-white"
          >
            Invitar Bot
          </a>
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition hover:text-white"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            SebasLoadJs
          </a>
        </div>
      </div>
    </footer>
  )
}
