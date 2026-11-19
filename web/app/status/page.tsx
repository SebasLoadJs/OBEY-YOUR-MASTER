"use client";

import { Activity, CheckCircle2, Database, Radio, Server } from "lucide-react";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";

interface HealthResponse {
  ok: boolean;
  uptimeMs: number;
  discord: string;
  database: string;
}

export default function StatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      api
        .get<HealthResponse>("/health")
        .then(setHealth)
        .catch(() => setHealth(null))
        .finally(() => setLoading(false));
    };
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, []);

  const uptimeMins = health ? Math.floor(health.uptimeMs / 60_000) : 0;

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-[1000px] px-4 py-10 sm:px-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white">Estado del Sistema</h1>
            <p className="mt-1 text-sm text-zinc-400">Monitoreo en vivo de API Hono, Discord Gateway y MongoDB.</p>
          </div>
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
              health?.ok
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                : "border-rose-500/30 bg-rose-500/10 text-rose-400"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{loading ? "Consultando…" : health?.ok ? "Operativo" : "Sin respuesta"}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#111117] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <Server className="h-4 w-4 text-rose-400" />
              <span>Discord Gateway</span>
            </div>
            <p className="mt-3 font-mono text-xl font-bold capitalize text-white">
              {health?.discord ?? "—"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111117] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <Database className="h-4 w-4 text-emerald-400" />
              <span>MongoDB Atlas</span>
            </div>
            <p className="mt-3 font-mono text-xl font-bold capitalize text-white">
              {health?.database ?? "—"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#111117] p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
              <Activity className="h-4 w-4 text-amber-400" />
              <span>Tiempo Activo</span>
            </div>
            <p className="mt-3 font-mono text-xl font-bold text-white">{uptimeMins}m</p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#111117] p-5">
          <div className="flex items-center gap-3">
            <Radio className="h-5 w-5 text-rose-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Nodos de Audio NyxLink / Lavalink</h2>
              <p className="text-xs text-zinc-400">
                Para ver la latencia en milisegundos, CPU y memoria por servidor de audio, abre el Estudio Musical de
                cualquier servidor y entra a la pestaña <strong className="text-zinc-200">Nodos de audio</strong>.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
