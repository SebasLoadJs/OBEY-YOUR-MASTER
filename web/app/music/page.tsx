"use client";

import { Disc3, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import type { GuildSummary, MeResponse } from "@/lib/types";

export default function MusicEntryPage() {
  const router = useRouter();
  const [guilds, setGuilds] = useState<GuildSummary[] | null>(null);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    api
      .get<{ user: MeResponse["user"]; guilds?: GuildSummary[] }>("/auth/me")
      .then((res) => {
        if (res.user === null) {
          setUnauth(true);
          return;
        }
        const list = res.guilds ?? [];
        if (list.length === 1 && list[0]) {
          router.replace(`/guilds/${list[0].id}/music`);
          return;
        }
        setGuilds(list);
      })
      .catch(() => setUnauth(true));
  }, [router]);

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        {unauth ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#111117] py-16 px-6 text-center">
            <img src="/obey-v7/materiales-A/reproduccion/motion.gif" alt="" className="mb-4 h-12 w-12" />
            <h1 className="text-2xl font-black text-white">Accede al Estudio Musical</h1>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              Conéctate con Discord para controlar la cola de música, letras sincronizadas y nodos de audio de tus
              servidores.
            </p>
            <a
              href="/api/auth/login"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              <LogIn className="h-4 w-4" />
              <span>Entrar con Discord</span>
            </a>
          </div>
        ) : guilds === null ? (
          <div className="space-y-3">
            <div className="h-8 w-56 animate-pulse rounded-lg bg-white/[0.06]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#111117]" />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-black text-white">Elige una sala para abrir el Estudio</h1>
              <p className="mt-1 text-sm text-zinc-400">Tus servidores disponibles con OBEY.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {guilds.map((g) => (
                <Link
                  key={g.id}
                  href={`/guilds/${g.id}/music`}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#111117] p-4 transition-colors hover:border-rose-500/40 hover:bg-[#16161f]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {g.iconUrl ? (
                      <img src={g.iconUrl} alt={g.name} className="h-11 w-11 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-800 text-xs font-bold">
                        {g.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{g.name}</p>
                      <p className="font-mono text-[11px] text-zinc-500">{g.id}</p>
                    </div>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-600/15 text-rose-400">
                    <Disc3 className="h-4 w-4" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
