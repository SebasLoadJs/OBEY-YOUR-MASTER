"use client";

import { Disc3, Shield, Sliders, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";
import type { RoleSummary } from "@/lib/types";

interface MusicSettings {
  enabled: boolean;
  djRoleIds: string[];
}

export default function GuildPanelPage() {
  const params = useParams<{ guildId: string }>();
  const guildId = params.guildId;

  const [guildName, setGuildName] = useState<string>("");
  const [music, setMusic] = useState<MusicSettings | null>(null);
  const [roles, setRoles] = useState<RoleSummary[]>([]);

  useEffect(() => {
    api
      .get<{ name?: string }>(`/guilds/${guildId}/overview`)
      .then((res) => setGuildName(res.name ?? guildId))
      .catch(() => setGuildName(guildId));

    api
      .get<MusicSettings>(`/guilds/${guildId}/music`)
      .then(setMusic)
      .catch(() => null);

    api
      .get<RoleSummary[]>(`/guilds/${guildId}/roles`)
      .then((res) => setRoles(Array.isArray(res) ? res : []))
      .catch(() => setRoles([]));
  }, [guildId]);

  const toggleMusic = async () => {
    if (!music) return;
    try {
      const next = await api.patch<MusicSettings>(`/guilds/${guildId}/music`, { enabled: !music.enabled });
      setMusic(next);
      toast.success(next.enabled ? "Música habilitada" : "Música deshabilitada");
    } catch {
      toast.error("No se pudo guardar el ajuste");
    }
  };

  const toggleDjRole = async (roleId: string) => {
    if (!music) return;
    const exists = music.djRoleIds.includes(roleId);
    const djRoleIds = exists ? music.djRoleIds.filter((id) => id !== roleId) : [...music.djRoleIds, roleId];
    try {
      const next = await api.patch<MusicSettings>(`/guilds/${guildId}/music`, { djRoleIds });
      setMusic(next);
      toast.success("Roles DJ actualizados");
    } catch {
      toast.error("No se pudieron actualizar los roles DJ");
    }
  };

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/[0.08] bg-[#111117] p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">Panel del Servidor</p>
            <h1 className="mt-1 text-2xl font-black text-white">{guildName || "Cargando…"}</h1>
            <p className="font-mono text-xs text-zinc-500">{guildId}</p>
          </div>
          <Link
            href={`/guilds/${guildId}/music`}
            className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
          >
            <Disc3 className="h-4 w-4" />
            <span>Abrir Estudio Musical</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sliders className="h-4 w-4 text-rose-400" />
                <h2 className="text-base font-bold text-white">Sistema de Música</h2>
              </div>
              {music && (
                <button
                  type="button"
                  onClick={() => void toggleMusic()}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                    music.enabled ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {music.enabled ? "Activo" : "Desactivado"}
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              Activa o desactiva el reproductor musical y selecciona qué roles tienen permisos de DJ.
            </p>

            {music && roles.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  <Users className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Roles de DJ ({music.djRoleIds.length})</span>
                </p>
                <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                  {roles
                    .filter((r) => r.name !== "@everyone")
                    .map((role) => {
                      const selected = music.djRoleIds.includes(role.id);
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => void toggleDjRole(role.id)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            selected
                              ? "border-rose-500/40 bg-rose-500/20 text-rose-200"
                              : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white"
                          }`}
                        >
                          @{role.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Shield className="h-4 w-4 text-rose-400" />
              <h2 className="text-base font-bold text-white">Panel Completo de Testify</h2>
            </div>
            <p className="text-xs leading-relaxed text-zinc-400">
              Para editar reglas avanzadas de moderación, tickets, economía, niveles, anti-raid y bienvenida, puedes
              acceder a los módulos administrativos directamente desde el bot o el panel clásico.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/commands"
                className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
              >
                Ver comandos
              </Link>
              <Link
                href="/status"
                className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
              >
                Estado en vivo
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
