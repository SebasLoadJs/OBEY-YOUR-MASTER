"use client";

import { Disc3, LogIn, LogOut, Menu, Server, Terminal, Activity, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AuthUser } from "@/lib/types";

export function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api
      .get<{ user: AuthUser | null }>("/auth/me")
      .then((res) => setUser(res.user ?? null))
      .catch(() => setUser(null));
  }, []);

  const links = [
    { href: "/music", label: "Estudio Musical", icon: Disc3 },
    { href: "/guilds", label: "Servidores", icon: Server },
    { href: "/commands", label: "Comandos", icon: Terminal },
    { href: "/status", label: "Estado", icon: Activity },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#09090d]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600/15 ring-1 ring-rose-500/30">
            <img src="/obey-v7/materiales-A/reproduccion/motion.gif" alt="OBEY" className="h-6 w-6 object-contain" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-white">
            OBEY<span className="text-rose-500">.</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-white/[0.08] text-white"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-rose-400" : "text-zinc-500"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/guilds"
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08]"
              >
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.username} className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold">
                    {user.username.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline">{user.globalName ?? user.username}</span>
              </Link>
              <a
                href="/api/auth/logout"
                title="Cerrar sesión"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <a
              href="/api/auth/login"
              className="flex items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-transform hover:bg-rose-500 active:scale-95"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Entrar con Discord</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-zinc-300 md:hidden"
            aria-label="Menú"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-white/[0.06] bg-[#0c0c12] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.06]"
                >
                  <Icon className="h-4 w-4 text-rose-400" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
