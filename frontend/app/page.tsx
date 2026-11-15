'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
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
  Mic2,
  Play,
  Radio,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  UserPlus,
} from 'lucide-react'
import { request } from '../lib/api'
import type { PublicHealth, PublicStats } from '../lib/types'

export default function HomePage() {
  const [health, setHealth] = useState<PublicHealth | null>(null)
  const [stats, setStats] = useState<PublicStats | null>(null)

  useEffect(() => {
    request<PublicHealth>('/health').then(setHealth).catch(() => null)
    request<PublicStats>('/api/stats').then(setStats).catch(() => null)
  }, [])

  const isHealthy = health?.status === 'ok'

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#0a0a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-sm font-black text-white shadow-md shadow-rose-500/30">
              O
            </span>
            <span className="text-xl font-extrabold tracking-tight text-white">
              OBEY<span className="text-rose-500">.</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-zinc-400 md:flex">
            <a href="#funciones" className="transition hover:text-white">
              Funciones
            </a>
            <a href="#gestion" className="transition hover:text-white">
              Gestión
            </a>
            <Link href="/commands" className="transition hover:text-white">
              Comandos
            </Link>
            <Link href="/status" className="transition hover:text-white">
              Estado
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/panel?view=overview"
              className="hidden rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 sm:inline-flex"
            >
              Panel de Gestión
            </Link>
            <Link
              href="/panel?view=music"
              className="rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-rose-500/25 transition hover:bg-rose-400"
            >
              Estudio Musical
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1b1118] via-[#111116] to-[#0a0a0c] p-8 sm:p-12 lg:p-14">
          <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isHealthy ? 'bg-emerald-400' : health ? 'bg-amber-400' : 'bg-rose-400'
                  }`}
                />
                {isHealthy ? 'Bot y nodos de audio en línea' : 'OBEY Music & Server Studio'}
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.1]">
                Tu bot de Discord con <span className="text-rose-400">Estudio Musical</span> y{' '}
                <span className="text-rose-400">Gestión Total</span>.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400">
                Controla música en vivo con letras sincronizadas, cola compartida y playlists personales, y administra
                bienvenida, logs, tarjetas, nodos y estructura de tu servidor desde un panel unificado.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="/login?returnTo=/panel"
                  className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:bg-rose-400"
                >
                  Iniciar sesión con Discord
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/panel?view=overview"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <LayoutDashboard className="h-4 w-4 text-rose-400" />
                  Gestionar Servidor
                </Link>
              </div>
            </div>

            {/* Visual Mini-Preview of the Studio */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0d12]/90 p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                </div>
                <span className="text-[11px] font-medium text-zinc-500">OBEY Studio · En vivo</span>
              </div>

              <div className="grid grid-cols-[1fr_140px] gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-zinc-400">
                    <Disc3 className="h-3.5 w-3.5 text-rose-400" />
                    <span>Spotify · YouTube Music · Apple Music</span>
                  </div>
                  <div className="space-y-1.5 rounded-xl border border-white/5 bg-white/[0.02] p-2.5">
                    {['Cola sincronizada en tiempo real', 'Letras LRC línea por línea', 'Playlists y Favoritos ❤️'].map(
                      (item, i) => (
                        <div key={item} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs">
                          <span className="flex items-center gap-2 text-zinc-200">
                            <span className="text-[10px] text-zinc-500">0{i + 1}</span>
                            {item}
                          </span>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        </div>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-xl bg-gradient-to-br from-rose-900/60 to-[#161219] p-3 ring-1 ring-white/10">
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-rose-200">
                      <span className="inline-flex items-center gap-1">
                        <Mic2 className="h-3 w-3" /> Letras
                      </span>
                      <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                    </div>
                    <p className="mt-3 text-xs font-bold leading-snug text-white">
                      Controla el bot desde Discord o desde la web al instante.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[10px] text-rose-200/70">Lavalink v4</span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-black">
                      <Play className="ml-0.5 h-3 w-3 fill-current" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Stats Strip */}
        {stats ? (
          <section className="mt-8 grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-[#121217] p-6 sm:grid-cols-4">
            <StatItem label="Servidores" value={stats.guilds ?? '—'} icon={<LayoutDashboard className="h-4 w-4" />} />
            <StatItem label="Usuarios" value={stats.users ?? '—'} icon={<Sparkles className="h-4 w-4" />} />
            <StatItem label="Reproductores activos" value={stats.players ?? 0} icon={<Activity className="h-4 w-4" />} />
            <StatItem label="Comandos" value="Slash & Prefix" icon={<Terminal className="h-4 w-4" />} />
          </section>
        ) : null}

        {/* Bento Grid: Music & Bot Features */}
        <section id="funciones" className="mt-16">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">Todo en una plataforma</p>
            <h2 className="mt-1 text-3xl font-bold text-white">Diseñado para comunidades activas</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <FeatureCard
              icon={<Disc3 className="h-5 w-5 text-rose-400" />}
              title="Estudio Musical en Vivo"
              description="Cola interactiva, búsqueda multiproveedor, filtros de audio, autoplay y letras sincronizadas por Socket.IO."
            />
            <FeatureCard
              icon={<UserPlus className="h-5 w-5 text-rose-400" />}
              title="Bienvenida y Tarjetas"
              description="Edita mensajes, canales y tarjetas visuales con sistema de borrador, vista previa y publicación segura."
            />
            <FeatureCard
              icon={<FileText className="h-5 w-5 text-rose-400" />}
              title="Registros (Logs) y Moderación"
              description="Configura canales de auditoría, exclusiones y reglas del servidor sin memorizar comandos largos."
            />
            <FeatureCard
              icon={<Sliders className="h-5 w-5 text-rose-400" />}
              title="Ajustes y Rol DJ"
              description="Define prefijo, idioma, volumen predeterminado, ecualizador y roles DJ por servidor."
            />
            <FeatureCard
              icon={<Radio className="h-5 w-5 text-rose-400" />}
              title="Nodos de Audio Lavalink v4"
              description="Monitorea la salud, latencia y disponibilidad de tus nodos de música y cambia de nodo al vuelo."
            />
            <FeatureCard
              icon={<Blocks className="h-5 w-5 text-rose-400" />}
              title="Constructor de Servidor"
              description="Organiza canales y roles con plantillas y puntos de restauración antes de aplicar cambios."
            />
          </div>
        </section>

        {/* How it works / Management CTA */}
        <section
          id="gestion"
          className="mt-16 rounded-3xl border border-white/10 bg-[#121217] p-8 sm:p-10"
        >
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">Gestión completa</p>
              <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Configura todo el bot sin salir del navegador
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                Cada cambio en el panel valida tus permisos reales de Discord (`ManageGuild`) y se guarda directo en
                MongoDB para reflejarse al instante en tu servidor.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/panel?view=overview"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:bg-zinc-200"
                >
                  Ir al Panel de Gestión
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/commands"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
                >
                  Ver Comandos Slash
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { icon: <Sliders className="h-4 w-4 text-rose-400" />, label: 'Ajustes Generales' },
                { icon: <UserPlus className="h-4 w-4 text-rose-400" />, label: 'Bienvenida' },
                { icon: <FileText className="h-4 w-4 text-rose-400" />, label: 'Logs del Servidor' },
                { icon: <ImageIcon className="h-4 w-4 text-rose-400" />, label: 'Tarjetas Visuales' },
                { icon: <Radio className="h-4 w-4 text-rose-400" />, label: 'Nodos de Audio' },
                { icon: <Shield className="h-4 w-4 text-rose-400" />, label: 'Permisos y Roles DJ' },
              ].map((mod) => (
                <div
                  key={mod.label}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 font-medium text-zinc-200"
                >
                  {mod.icon}
                  <span>{mod.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#08080a] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-zinc-500">
          <span>OBEY YOUR MASTER — Bot de Discord & Estudio Musical</span>
          <div className="flex items-center gap-5">
            <Link href="/commands" className="hover:text-zinc-300">
              Comandos
            </Link>
            <Link href="/status" className="hover:text-zinc-300">
              Estado
            </Link>
            <Link href="/panel" className="hover:text-zinc-300">
              Panel
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#121217] p-6 transition hover:border-white/20">
      <div className="mb-3 inline-flex rounded-xl bg-rose-500/10 p-2.5">{icon}</div>
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{description}</p>
    </div>
  )
}

function StatItem({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
    </div>
  )
}
