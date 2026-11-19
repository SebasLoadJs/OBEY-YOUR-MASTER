"use client";

import { motion } from "framer-motion";
import { ArrowRight, Disc3, Shield, Sparkles, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import type { SiteInfo } from "@/lib/types";

export default function HomePage() {
  const [site, setSite] = useState<SiteInfo | null>(null);

  useEffect(() => {
    api
      .get<SiteInfo>("/site")
      .then(setSite)
      .catch(() => null);
  }, []);

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:py-20">
        {/* Asymmetric Split Hero (taste-design) */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
            className="space-y-6 lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs font-medium text-zinc-300">
              <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
              <span>OBEY V7 · Next.js App Router + NyxLink Audio</span>
            </div>

            <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl leading-[1.08]">
              Tu sala musical{" "}
              <span className="inline-flex items-center align-middle rounded-2xl border border-white/10 bg-zinc-900 px-2.5 py-1 mx-1">
                <img
                  src="/obey-v7/materiales-A/reproduccion/motion.gif"
                  alt=""
                  className="h-8 w-8 sm:h-10 sm:w-10 object-contain"
                />
              </span>{" "}
              y control total{" "}
              <span className="inline-flex items-center align-middle rounded-2xl border border-white/10 bg-zinc-900 px-2.5 py-1 mx-1">
                <img
                  src="/obey-v7/materiales-A/escudo/motion.gif"
                  alt=""
                  className="h-8 w-8 sm:h-10 sm:w-10 object-contain"
                />
              </span>{" "}
              en Discord.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-zinc-400">
              {site?.tagline ??
                "Controla la reproducción multi-fuente de NyxLink, letras sincronizadas estilo karaoke, moderación avanzada y tarjetas Canvas V6 desde una sola plataforma rápida."}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/music"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-6 text-sm font-bold text-white transition-transform hover:bg-rose-500 active:scale-95"
              >
                <Disc3 className="h-4 w-4" />
                <span>Abrir Estudio Musical</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/guilds"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-6 text-sm font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08]"
              >
                <span>Ir al Panel de Servidores</span>
              </Link>
            </div>

            {/* Live Metrics Row */}
            <div className="flex flex-wrap items-center gap-6 pt-4 font-mono text-xs text-zinc-400">
              <div>
                <span className="block text-lg font-bold text-white">{site?.guilds ?? 7}</span>
                <span>Servidores activos</span>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <span className="block text-lg font-bold text-white">{site?.members ?? 358}</span>
                <span>Miembros conectados</span>
              </div>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <span className="block text-lg font-bold text-white">{site?.commands ?? 99}</span>
                <span>Comandos Slash &amp; Prefix</span>
              </div>
            </div>
          </motion.div>

          {/* Right: Visual Showcase Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 100, damping: 20, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl border border-white/10 bg-[#111117] p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/obey-v7/materiales-A/favorito/motion.gif"
                    alt="OBEY"
                    className="h-9 w-9 rounded-xl bg-white/[0.04] p-1"
                  />
                  <div>
                    <p className="text-sm font-bold text-white">Sistema Visual OBEY V7</p>
                    <p className="text-xs text-zinc-400">Materiales animados &amp; Canvas</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-400">
                  ONLINE
                </span>
              </div>

              {/* V7 Animated Materials Grid */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { name: "Audio", file: "reproduccion" },
                  { name: "Mezcla", file: "mezcla" },
                  { name: "Autoplay", file: "autoplay" },
                  { name: "Escudo", file: "escudo" },
                  { name: "Tickets", file: "ticket" },
                  { name: "Favorito", file: "favorito" },
                  { name: "Avisos", file: "avisos" },
                  { name: "Listo", file: "confirmacion" },
                ].map((item) => (
                  <div
                    key={item.file}
                    className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-center"
                  >
                    <img
                      src={`/obey-v7/materiales-A/${item.file}/motion.gif`}
                      alt={item.name}
                      className="h-8 w-8 object-contain"
                    />
                    <span className="text-[11px] font-medium text-zinc-400">{item.name}</span>
                  </div>
                ))}
              </div>

              {/* Static V6 Profile Badges */}
              <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <span className="text-xs font-medium text-zinc-400">Insignias V6</span>
                <div className="flex items-center gap-2">
                  {["crown", "diamond", "flame", "music", "gaming", "star"].map((b) => (
                    <img
                      key={b}
                      src={`/obey-v7/badges/obey_badge_${b}.png`}
                      alt={b}
                      className="h-6 w-6 object-contain"
                    />
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Asymmetric 2x2 Bento Features */}
        <section className="mt-20 grid grid-cols-1 gap-5 md:grid-cols-12">
          <div className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6 md:col-span-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600/15 text-rose-400">
                <Disc3 className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-white">Estudio Musical en Tiempo Real</h2>
            </div>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-400">
              Cola interactiva sincronizada con Socket.IO, búsqueda en Spotify, YouTube Music, Apple Music, Deezer y
              SoundCloud, letras karaoke con click-to-seek y presets DSP.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {["Spotify", "YT Music", "Apple Music", "Deezer", "SoundCloud"].map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-xs text-zinc-300"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6 md:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.06] text-zinc-200">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-white">Canvas V6 &amp; V7 Integrados</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Tarjetas dinámicas generadas en servidor para Bienvenida, Despedida, Now Playing y Perfil de usuario con
              insignias verificadas.
            </p>
            <Link
              href="/commands"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 hover:text-rose-300"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Explorar los 99 comandos</span>
            </Link>
          </div>

          <div className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6 md:col-span-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.06] text-zinc-200">
                <Shield className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-bold text-white">Moderación, AutoMod y Tickets</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Protección anti-raid, casos de moderación con apelaciones, registros de auditoría y panel de configuración
              por servidor.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-white/[0.08] bg-gradient-to-br from-rose-950/40 via-[#111117] to-[#111117] p-6 md:col-span-7">
            <div>
              <h2 className="text-xl font-bold text-white">¿Listo para controlar tu sala?</h2>
              <p className="mt-2 text-sm text-zinc-400">
                Inicia sesión con Discord, elige tu servidor y abre el Estudio Musical a pantalla completa.
              </p>
            </div>
            <div className="mt-6">
              <Link
                href="/music"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black transition-transform hover:bg-zinc-200 active:scale-95"
              >
                <span>Ir al Estudio Musical</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
