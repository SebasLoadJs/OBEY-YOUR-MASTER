"use client";

import { Search, Terminal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";

interface CommandItem {
  name: string;
  description: string;
  category: string;
  usage?: string;
}

export default function CommandsPage() {
  const [commands, setCommands] = useState<CommandItem[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ commands?: CommandItem[] }>("/commands")
      .then((res) => setCommands(res.commands ?? []))
      .catch(() => setCommands([]))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const set = new Set(commands.map((c) => c.category).filter(Boolean));
    return ["all", ...Array.from(set).sort()];
  }, [commands]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((c) => {
      if (category !== "all" && c.category !== category) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
    });
  }, [commands, query, category]);

  return (
    <div className="min-h-dvh bg-[#09090d] text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white">Comandos de OBEY</h1>
            <p className="mt-1 text-sm text-zinc-400">
              Catálogo completo de comandos Slash (`/`) y de prefijo.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar comando…"
              className="h-10 w-full rounded-full border border-white/10 bg-[#111117] pl-10 pr-4 text-xs text-white placeholder-zinc-500 focus:border-rose-500/50 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                category === cat
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              {cat === "all" ? `Todos (${commands.length})` : cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#111117]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((cmd) => (
              <div
                key={cmd.name}
                className="rounded-2xl border border-white/[0.07] bg-[#111117] p-4 transition-colors hover:border-white/15"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-white">
                    <Terminal className="h-3.5 w-3.5 text-rose-400" />/{cmd.name}
                  </span>
                  <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] capitalize text-zinc-400">
                    {cmd.category}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{cmd.description}</p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
