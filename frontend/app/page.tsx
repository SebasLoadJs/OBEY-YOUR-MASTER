'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  Blocks,
  CheckCircle2,
  Disc3,
  FileText,
  Heart,
  Image as ImageIcon,
  LayoutDashboard,
  MessageCircle,
  Mic2,
  Play,
  PlusCircle,
  Radio,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  UserPlus,
} from 'lucide-react'
import { BotAvatar, GitHubIcon, PublicFooter, PublicNavbar } from '../components/PublicChrome'
import { OBEY_LINKS, usePublicHealth } from '../lib/use-public-health'

type PreviewTab = 'music' | 'logs' | 'community'

const PREVIEW_TABS: Record<
  PreviewTab,
  {
    label: string
    badge: string
    title: string
    subtitle: string
    items: string[]
    accent: string
  }
> = {
  music: {
    label: 'Estudio Musical',
    badge: 'Lavalink v4 · Multi-Nodo',
    title: 'Audio sin cortes ni reinicios',
    subtitle: 'Spotify · YouTube Music · Apple Music',
    items: [
      'Cola sincronizada en tiempo real por Socket.IO',
      'Letras LRC sincronizadas línea por línea',
      'Playlists personales y Favoritos con arranque instantáneo',
    ],
    accent: 'Controla reproducción, volumen, filtros y nodos desde Discord o el navegador.',
  },
  logs: {
    label: 'Logs & Auditoría',
    badge: 'Cero eventos omitidos',
    title: 'Auditoría detallada en tu servidor',
    subtitle: 'Mensajes · Roles · Moderación · Voz',
    items: [
      'Caché ampliado y recuperación por Audit Log de Discord',
      'Canales separados para mensajes, miembros, moderación y voz',
      'Control granular de contenido y canales excluidos desde /panel',
    ],
    accent: 'Cada edición, borrado o cambio de rol queda registrado con autor y contexto.',
  },
  community: {
    label: 'Comunidad & Panel',
    badge: 'ManageGuild · MongoDB',
    title: 'Gestión completa en segundos',
    subtitle: 'Bienvenida · Tickets · Niveles · Embeds',
    items: [
      'Editor visual de bienvenida y tarjetas gráficas OBEY v6',
      'Sistema de tickets, AutoMod y moderación configurables',
      'Ranking público en tiempo real y constructor de canales',
    ],
    accent: 'Administra tu servidor desde desktop o móvil con cambios guardados al instante.',
  },
}

const EQ_HEIGHTS = [0.45, 0.9, 0.6, 1, 0.5, 0.85, 0.4]

export default function HomePage() {
  const { health } = usePublicHealth(30000)
  const [previewTab, setPreviewTab] = useState<PreviewTab>('music')

  const supportUrl = health?.supportServer || OBEY_LINKS.supportServer
  const inviteUrl = health?.inviteUrl || OBEY_LINKS.invite
  const githubUrl = health?.githubUrl || OBEY_LINKS.github
  const activeTab = PREVIEW_TABS[previewTab]

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0c] text-zinc-100">
      <PublicNavbar active="home" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24 pt-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1d111a] via-[#111116] to-[#0a0a0c] p-7 sm:p-11 lg:p-14">
          <motion.div
            aria-hidden
            animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.5, 0.35] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-rose-500/20 blur-3xl"
          />
          <motion.div
            aria-hidden
            animate={{ scale: [1, 1.12, 1], opacity: [0.2, 0.35, 0.2] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-fuchsia-500/15 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 py-1 pl-1.5 pr-3.5 text-xs text-zinc-200 backdrop-blur">
                  <BotAvatar size={26} showPulse />
                  <span className="font-semibold text-white">{health?.botName || 'OBEY YOUR MASTER'}</span>
                  <span className="text-zinc-500">·</span>
                  <span className={health?.ready ? 'text-emerald-300' : 'text-rose-300'}>
                    {health?.ready
                      ? `En línea${health.pingMs !== null ? ` (${health.pingMs} ms)` : ''}`
                      : 'Bot & Estudio Musical'}
                  </span>
                </div>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.08]">
                Tu bot de Discord con{' '}
                <span className="bg-gradient-to-r from-rose-400 via-pink-400 to-rose-300 bg-clip-text text-transparent">
                  Estudio Musical
                </span>{' '}
                y{' '}
                <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                  Gestión Total
                </span>
                .
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400">
                Reproduce música estable con letras sincronizadas, cola compartida y playlists personales, y administra
                bienvenida, logs completos, tarjetas, tickets y nodos desde un panel web rápido y animado.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <motion.a
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  href="/login?returnTo=/panel"
                  className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/30 transition hover:bg-rose-400"
                >
                  Abrir Panel Web
                  <ArrowRight className="h-4 w-4" />
                </motion.a>
                <motion.a
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href={inviteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <PlusCircle className="h-4 w-4 text-rose-400" />
                  Invitar a OBEY
                </motion.a>
                <motion.a
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href={supportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-5 py-3 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
                >
                  <MessageCircle className="h-4 w-4 text-rose-400" />
                  Servidor OBEY
                </motion.a>
              </div>
            </motion.div>

            {/* Interactive Animated Studio Preview */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-white/10 bg-[#0d0d12]/95 p-4 shadow-2xl backdrop-blur"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <BotAvatar size={24} showPulse />
                  <span className="text-xs font-semibold text-zinc-200">OBEY Studio · Live</span>
                </div>
                <div className="flex items-end gap-0.5" aria-hidden>
                  {EQ_HEIGHTS.map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{ scaleY: [0.35, h, 0.35] }}
                      transition={{
                        duration: 1.1 + i * 0.12,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      style={{ originY: 1 }}
                      className="h-3.5 w-1 rounded-full bg-rose-400"
                    />
                  ))}
                </div>
              </div>

              {/* Tab Switcher */}
              <div className="mb-3 flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
                {(Object.keys(PREVIEW_TABS) as PreviewTab[]).map((key) => {
                  const active = previewTab === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreviewTab(key)}
                      className={`relative flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {active ? (
                        <motion.span
                          layoutId="hero-preview-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-rose-500/25 ring-1 ring-rose-500/40"
                        />
                      ) : null}
                      <span className="relative z-10">{PREVIEW_TABS[key].label}</span>
                    </button>
                  )
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={previewTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="grid gap-3 sm:grid-cols-[1fr_148px]"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-zinc-300">
                      <Disc3 className="h-3.5 w-3.5 text-rose-400" />
                      <span>{activeTab.subtitle}</span>
                    </div>
                    <div className="space-y-1.5 rounded-xl border border-white/5 bg-white/[0.02] p-2.5">
                      {activeTab.items.map((item, i) => (
                        <div key={item} className="flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 text-xs">
                          <span className="flex items-start gap-2 text-zinc-200">
                            <span className="mt-0.5 text-[10px] text-zinc-500">0{i + 1}</span>
                            <span>{item}</span>
                          </span>
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-rose-900/60 to-[#161219] p-3 ring-1 ring-white/10">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-rose-200">
                        <span className="inline-flex items-center gap-1">
                          <Mic2 className="h-3 w-3" /> OBEY
                        </span>
                        <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                      </div>
                      <p className="mt-2.5 text-xs font-bold leading-snug text-white">{activeTab.title}</p>
                      <p className="mt-1.5 text-[11px] leading-snug text-rose-100/75">{activeTab.accent}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-[10px] text-rose-200/80">{activeTab.badge}</span>
                      <Link
                        href="/panel?view=music"
                        aria-label="Abrir Estudio Musical"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-black transition hover:scale-105"
                      >
                        <Play className="ml-0.5 h-3 w-3 fill-current" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </section>

        {/* Live Stats Strip */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className="mt-8 grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-[#121217] p-6 sm:grid-cols-4"
        >
          <StatItem label="Servidores" value={health?.guilds ?? '—'} icon={<LayoutDashboard className="h-4 w-4 text-rose-400" />} />
          <StatItem label="Usuarios" value={health?.users ?? '—'} icon={<Sparkles className="h-4 w-4 text-rose-400" />} />
          <StatItem label="Reproductores activos" value={health?.players ?? 0} icon={<Activity className="h-4 w-4 text-rose-400" />} />
          <StatItem
            label="Comandos Slash"
            value={health?.commandsCount ? `${health.commandsCount}+` : 'Slash & Prefix'}
            icon={<Terminal className="h-4 w-4 text-rose-400" />}
          />
        </motion.section>

        {/* Bento Grid: Music & Bot Features */}
        <section id="funciones" className="mt-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">Todo en una plataforma</p>
              <h2 className="mt-1 text-3xl font-bold text-white">Diseñado para comunidades activas</h2>
            </div>
            <Link
              href="/commands"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300 transition hover:text-rose-200"
            >
              Explorar comandos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                icon: <Disc3 className="h-5 w-5 text-rose-400" />,
                title: 'Estudio Musical en Vivo',
                description:
                  'Cola interactiva, búsqueda multiproveedor, playlists, favoritos ❤️, filtros de audio y letras sincronizadas por Socket.IO.',
              },
              {
                icon: <UserPlus className="h-5 w-5 text-rose-400" />,
                title: 'Bienvenida y Tarjetas v6',
                description:
                  'Edita mensajes, canales y tarjetas visuales con sistema de borrador, vista previa y publicación segura.',
              },
              {
                icon: <FileText className="h-5 w-5 text-rose-400" />,
                title: 'Registros (Logs) y Moderación',
                description:
                  'Auditoría completa con recuperación de roles, mensajes borrados, voz y filtros por categoría desde la web.',
              },
              {
                icon: <Sliders className="h-5 w-5 text-rose-400" />,
                title: 'Ajustes, Tickets y Rol DJ',
                description:
                  'Define prefijo, idioma, tickets de soporte, volumen predeterminado y permisos DJ por servidor.',
              },
              {
                icon: <Radio className="h-5 w-5 text-rose-400" />,
                title: 'Nodos de Audio Lavalink v4',
                description:
                  'Supervisa la salud y estado real de cada nodo de audio con failover automático sin reinicios inesperados.',
              },
              {
                icon: <Blocks className="h-5 w-5 text-rose-400" />,
                title: 'Constructor y Clasificación',
                description:
                  'Organiza canales y roles con plantillas seguras y comparte el ranking de actividad de tu comunidad.',
              },
            ].map((feature, idx) => (
              <FeatureCard key={feature.title} {...feature} delay={idx * 0.04} />
            ))}
          </div>
        </section>

        {/* Management & Community CTA */}
        <motion.section
          id="gestion"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          className="mt-16 rounded-3xl border border-white/10 bg-gradient-to-br from-[#161219] via-[#121217] to-[#0e0e12] p-8 sm:p-10"
        >
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <div className="mb-3 flex items-center gap-3">
                <BotAvatar size={42} showPulse />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">Gestión & Soporte</p>
                  <p className="text-xs text-zinc-400">Comunidad oficial OBEY & código en GitHub</p>
                </div>
              </div>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">
                Configura todo el bot sin salir del navegador
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Cada cambio en el panel valida tus permisos reales de Discord (<code className="text-zinc-200">ManageGuild</code>) y se
                guarda directo en MongoDB. Si necesitas ayuda o quieres probar novedades, únete al servidor oficial de OBEY.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/panel?view=overview"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:bg-zinc-200"
                >
                  Ir al Panel de Gestión
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <a
                  href={supportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 px-5 py-2.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-rose-400" />
                  Soporte OBEY
                </a>
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                  GitHub · SebasLoadJs
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { icon: <Sliders className="h-4 w-4 text-rose-400" />, label: 'Ajustes Generales', view: 'settings' },
                { icon: <UserPlus className="h-4 w-4 text-rose-400" />, label: 'Bienvenida', view: 'welcome' },
                { icon: <FileText className="h-4 w-4 text-rose-400" />, label: 'Logs del Servidor', view: 'logs' },
                { icon: <ImageIcon className="h-4 w-4 text-rose-400" />, label: 'Tarjetas Visuales', view: 'cards' },
                { icon: <Radio className="h-4 w-4 text-rose-400" />, label: 'Nodos de Audio', view: 'nodes' },
                { icon: <Shield className="h-4 w-4 text-rose-400" />, label: 'Moderación y AutoMod', view: 'moderation' },
              ].map((mod) => (
                <Link
                  key={mod.label}
                  href={`/panel?view=${mod.view}`}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 font-medium text-zinc-200 transition hover:border-rose-500/40 hover:bg-white/[0.06]"
                >
                  {mod.icon}
                  <span>{mod.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </motion.section>
      </main>

      <PublicFooter />
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  description,
  delay = 0,
}: {
  icon: React.ReactNode
  title: string
  description: string
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.25, delay }}
      whileHover={{ y: -3 }}
      className="rounded-2xl border border-white/10 bg-[#121217] p-6 transition hover:border-rose-500/30"
    >
      <div className="mb-3 inline-flex rounded-xl bg-rose-500/10 p-2.5">{icon}</div>
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{description}</p>
    </motion.div>
  )
}

function StatItem({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/[0.02] p-3">
      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  )
}
