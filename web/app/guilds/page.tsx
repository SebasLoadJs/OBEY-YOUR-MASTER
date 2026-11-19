"use client";

import { motion } from "framer-motion";
import { Disc3, LogIn, Server, Settings2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import type { GuildSummary, MeResponse } from "@/lib/types";

export default function GuildsPage() {
  const [data, setData] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    api
      .get<{ user: MeResponse["user"]; guilds?: GuildSummary[] }>("/auth/me")
      .then((res) => {
        if (res.user === null) setUnauth(true);
        else setData({ user: res.user, guilds: res.guilds ?? [] });
      })
      .catch(() => setUnauth(true))
      .finally(() => setLoading(false));
  }, []);

  const guilds: GuildSummary[] = data?.guilds ?? [];

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white">Tus Servidores</h1>
            <p className="mt-1 text-sm text-zinc-400">
              Selecciona un servidor para abrir su Estudio Musical o administrar sus ajustes.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111117]" />
            ))}
          </div>
        ) : unauth ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#111117] py-16 px-6 text-center">
            <Server className="mb-4 h-10 w-10 text-rose-400" />
            <h2 className="text-xl font-bold text-white">Inicia sesión con Discord</h2>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              Necesitas autenticarte con tu cuenta de Discord para ver tus servidores y controlar el Estudio Musical.
            </p>
            <a
              href="/api/auth/login"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar con Discord</span>
            </a>
          </div>
        ) : guilds.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-[#111117] py-14 text-center text-sm text-zinc-400">
            No encontramos servidores donde tengas permisos de gestión con OBEY activo.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guilds.map((g, idx) => (
              <motion.div
                key={g.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111117] p-5 transition-colors hover:border-white/15"
              >
                <div className="flex items-center gap-3.5">
                  {g.iconUrl ? (
                    <img src={g.iconUrl} alt={g.name} className="h-12 w-12 rounded-2xl object-cover" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800 text-sm font-bold text-zinc-300">
                      {g.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-base font-bold text-white">{g.name}</h2>
                    <p className="font-mono text-[11px] text-zinc-500">{g.id}</p>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  <Link
                    href={`/guilds/${g.id}/music`}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
                  >
                    <Disc3 className="h-3.5 w-3.5" />
                    <span>Estudio Musical</span>
                  </Link>
                  <Link
                    href={`/guilds/${g.id}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span>Panel</span>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
