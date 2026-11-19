"use client";

import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Cpu,
  Disc3,
  HardDrive,
  Heart,
  Home,
  ListMusic,
  ListPlus,
  Loader2,
  Mic2,
  Music2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Server,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { io } from "socket.io-client";
import { toast } from "sonner";
import { api, formatMs } from "@/lib/api";
import type {
  AudioNodeInfo,
  ChannelSummary,
  LyricsResponse,
  PlayerSnapshot,
  TrackItem,
} from "@/lib/types";

type StudioTab = "home" | "search" | "queue" | "lyrics" | "likes" | "playlists" | "history" | "nodes";

const SOURCES = [
  { id: "auto", label: "Todo" },
  { id: "spotify", label: "Spotify" },
  { id: "ytmusic", label: "YT Music" },
  { id: "youtube", label: "YouTube" },
  { id: "applemusic", label: "Apple Music" },
  { id: "deezer", label: "Deezer" },
  { id: "soundcloud", label: "SoundCloud" },
] as const;

const FILTER_PRESETS = [
  { id: "clear", label: "Sin filtro" },
  { id: "bassboost-low", label: "Bass Boost (Suave)" },
  { id: "bassboost-medium", label: "Bass Boost (Medio)" },
  { id: "bassboost-high", label: "Bass Boost (Fuerte)" },
  { id: "nightcore", label: "Nightcore" },
  { id: "vaporwave", label: "Vaporwave" },
  { id: "8d", label: "Audio 8D" },
  { id: "karaoke", label: "Karaoke" },
  { id: "soft", label: "Suave" },
  { id: "pop", label: "Pop" },
  { id: "treblebass", label: "Treble Bass" },
] as const;

interface LikeItem {
  trackId: string;
  title: string;
  author: string;
  uri: string;
}

interface PlaylistItem {
  name: string;
  tracks: { url: string; info?: { title?: string; author?: string } | null }[];
}

interface HistoryItem {
  title: string;
  author: string;
  uri: string;
  playedAt: string;
}

export function MusicStudioApp({ guildId }: { guildId: string }) {
  const [guildName, setGuildName] = useState<string>("");
  const [state, setState] = useState<PlayerSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [realtime, setRealtime] = useState<"connecting" | "connected" | "disconnected">("connecting");

  const [tab, setTab] = useState<StudioTab>("home");
  const [voiceChannels, setVoiceChannels] = useState<{ id: string; name: string }[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [searchSource, setSearchSource] = useState("auto");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<TrackItem[]>([]);

  const [lyrics, setLyrics] = useState<LyricsResponse | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);

  const [likes, setLikes] = useState<LikeItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [nodes, setNodes] = useState<AudioNodeInfo[]>([]);
  const [playlistName, setPlaylistName] = useState("");

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [volumeDraft, setVolumeDraft] = useState(100);
  const [seekingMs, setSeekingMs] = useState<number | null>(null);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const refreshPlayer = useCallback(async () => {
    try {
      const snap = await api.get<PlayerSnapshot>(`/guilds/${guildId}/music/player`);
      setState(snap);
      setVolumeDraft(snap.volume);
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [guildId]);

  const refreshLibrary = useCallback(async () => {
    const [likesRes, playlistsRes, historyRes] = await Promise.allSettled([
      api.get<{ likes: LikeItem[] }>(`/guilds/${guildId}/music/player/likes`),
      api.get<{ playlists: PlaylistItem[] }>(`/guilds/${guildId}/music/player/playlists`),
      api.get<{ history: HistoryItem[] }>(`/guilds/${guildId}/music/player/history`),
    ]);
    if (likesRes.status === "fulfilled") setLikes(likesRes.value.likes);
    if (playlistsRes.status === "fulfilled") setPlaylists(playlistsRes.value.playlists);
    if (historyRes.status === "fulfilled") setHistory(historyRes.value.history);
  }, [guildId]);

  const refreshNodes = useCallback(async () => {
    try {
      const res = await api.get<{ nodes: AudioNodeInfo[] }>(`/guilds/${guildId}/music/player/nodes`);
      setNodes(res.nodes);
    } catch {
      setNodes([]);
    }
  }, [guildId]);

  useEffect(() => {
    void refreshPlayer();
    void refreshLibrary();
    void refreshNodes();

    api
      .get<{ name?: string }>(`/guilds/${guildId}/overview`)
      .then((res) => setGuildName(res.name ?? ""))
      .catch(() => null);

    api
      .get<ChannelSummary[]>(`/guilds/${guildId}/channels`)
      .then((list) => {
        const voices = (Array.isArray(list) ? list : [])
          .filter((c) => c.kind === "voice")
          .map((c) => ({ id: c.id, name: c.name ?? c.id }));
        setVoiceChannels(voices);
        if (voices[0] && !selectedVoiceId) setSelectedVoiceId(voices[0].id);
      })
      .catch(() => setVoiceChannels([]));
  }, [guildId, refreshPlayer, refreshLibrary, refreshNodes]);

  // Realtime Socket.IO subscription
  useEffect(() => {
    const socket = io({ path: "/socket.io", withCredentials: true });
    socket.on("connect", () => {
      setRealtime("connected");
      socket.emit("music:subscribe", { guildId });
    });
    socket.on("disconnect", () => setRealtime("disconnected"));
    socket.on("connect_error", () => setRealtime("disconnected"));
    socket.on("music:state", (incoming: PlayerSnapshot) => {
      setState((prev) => {
        if (prev && incoming.revision < prev.revision && incoming.sessionId === prev.sessionId) return prev;
        return incoming;
      });
    });
    socket.on("music:tick", (tick: { elapsed: number; playbackId: string | null }) => {
      setState((prev) => {
        if (!prev?.current || (tick.playbackId && prev.playbackId !== tick.playbackId)) return prev;
        return { ...prev, current: { ...prev.current, elapsed: tick.elapsed } };
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [guildId]);

  // Load lyrics when current track changes
  const currentTitle = state?.current?.title;
  const currentAuthor = state?.current?.author;
  useEffect(() => {
    if (!currentTitle) {
      setLyrics(null);
      return;
    }
    setLyricsLoading(true);
    const params = new URLSearchParams({ title: currentTitle });
    if (currentAuthor) params.set("author", currentAuthor);
    api
      .get<LyricsResponse>(`/guilds/${guildId}/music/player/lyrics?${params.toString()}`)
      .then(setLyrics)
      .catch(() => setLyrics(null))
      .finally(() => setLyricsLoading(false));
  }, [guildId, currentTitle, currentAuthor]);

  const sendAction = async (payload: Record<string, unknown>, label?: string) => {
    try {
      const res = await api.post<{ snapshot: PlayerSnapshot }>(`/guilds/${guildId}/music/player/action`, payload);
      setState(res.snapshot);
      if (label) toast.success(label);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo ejecutar la acción");
    }
  };

  const runSearch = async (e?: FormEvent, sourceOverride?: string) => {
    e?.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setTab("search");
    setSearching(true);
    try {
      const src = sourceOverride ?? searchSource;
      const params = new URLSearchParams({ q });
      if (src !== "auto") params.set("source", src);
      const res = await api.get<{ tracks: TrackItem[] }>(`/guilds/${guildId}/music/player/search?${params.toString()}`);
      setSearchResults(res.tracks);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al buscar pistas");
    } finally {
      setSearching(false);
    }
  };

  const handlePlay = (query: string, source?: string) => {
    const vc = selectedVoiceId !== "" ? selectedVoiceId : (state?.voiceChannelId ?? undefined);
    void sendAction(
      { action: "play", query, ...(source && source !== "auto" ? { source } : {}), ...(vc ? { voiceChannelId: vc } : {}) },
      "Reproduciendo",
    );
  };

  const handleEnqueue = (query: string, source?: string) => {
    const vc = selectedVoiceId !== "" ? selectedVoiceId : (state?.voiceChannelId ?? undefined);
    void sendAction(
      {
        action: "play",
        query,
        next: false,
        ...(source && source !== "auto" ? { source } : {}),
        ...(vc ? { voiceChannelId: vc } : {}),
      },
      "Añadido a la cola",
    );
  };

  const handleToggleLike = async (track: { title: string; author: string; uri: string | null; artworkUrl?: string | null; length?: number; sourceName?: string }) => {
    try {
      const trackId = track.uri ?? track.title;
      await api.post(`/guilds/${guildId}/music/player/likes/toggle`, {
        trackId,
        title: track.title,
        author: track.author,
        uri: track.uri ?? "",
        artworkUrl: track.artworkUrl ?? null,
        length: track.length ?? 0,
        sourceName: track.sourceName ?? "unknown",
      });
      await refreshLibrary();
    } catch {
      toast.error("No se pudo actualizar favoritos");
    }
  };

  const current = state?.current ?? null;
  const isPlaying = state?.status === "playing" && !state.paused;
  const currentId = current ? (current.uri ?? current.title) : "";
  const isCurrentLiked = Boolean(current && likes.some((l) => l.trackId === currentId || l.uri === current.uri));

  const totalMs = current?.length ?? 0;
  const elapsedMs = seekingMs ?? current?.elapsed ?? 0;
  const progressPct = totalMs > 0 ? Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100)) : 0;

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    if (totalMs <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetMs = Math.round(ratio * totalMs);
    setSeekingMs(targetMs);
    void sendAction({ action: "seek", position: targetMs });
    setTimeout(() => setSeekingMs(null), 350);
  };

  const syncedLines = lyrics?.synced ? lyrics.lines : [];
  let activeLyricIdx = -1;
  for (let i = 0; i < syncedLines.length; i += 1) {
    if ((syncedLines[i]?.ms ?? Infinity) <= elapsedMs) activeLyricIdx = i;
  }

  useEffect(() => {
    if (tab === "lyrics" && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeLyricIdx, tab]);

  const navItems: { id: StudioTab; label: string; icon: typeof Home; count?: number }[] = [
    { id: "home", label: "Inicio", icon: Home },
    { id: "search", label: "Explorar", icon: Search },
    { id: "queue", label: "Cola", icon: ListMusic, count: state?.queueTotal ?? 0 },
    { id: "lyrics", label: "Letras", icon: Mic2 },
    { id: "likes", label: "Favoritos", icon: Heart, count: likes.length },
    { id: "playlists", label: "Playlists", icon: ListPlus, count: playlists.length },
    { id: "history", label: "Historial", icon: Clock },
    { id: "nodes", label: "Nodos", icon: Radio },
  ];

  const VolumeIcon = volumeDraft === 0 ? VolumeX : volumeDraft < 50 ? Volume1 : Volume2;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#09090d] text-zinc-100">
      {/* Main 3-Column Body */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-white/[0.06] bg-[#0b0b0f] p-4 lg:w-64 lg:border-b-0 lg:border-r">
          <div className="space-y-5">
            <div className="flex items-center justify-between px-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600/15 ring-1 ring-rose-500/30">
                  <img
                    src={
                      isPlaying
                        ? "/obey-v7/materiales-A/reproduccion/motion.gif"
                        : "/obey-v7/materiales-A/reproduccion/idle-128.png"
                    }
                    alt="OBEY"
                    className="h-6 w-6 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold tracking-tight text-white">
                    OBEY <span className="text-rose-500">Studio</span>
                  </p>
                  <p className="truncate text-[11px] text-zinc-500">{guildName || guildId}</p>
                </div>
              </div>
            </div>

            <nav className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`relative flex shrink-0 items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                      active ? "text-white font-semibold" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="obey-studio-pill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-white/[0.08] ring-1 ring-white/[0.08]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? "text-rose-400" : "text-zinc-500"}`} />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === "number" && item.count > 0 && (
                      <span className="relative z-10 ml-2 rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-4 hidden space-y-2 border-t border-white/[0.06] pt-4 lg:block">
            <label htmlFor="vc-select" className="block text-[11px] font-medium text-zinc-500">
              Canal de voz
            </label>
            <select
              id="vc-select"
              value={selectedVoiceId !== "" ? selectedVoiceId : (state?.voiceChannelId ?? "")}
              onChange={(e) => setSelectedVoiceId(e.target.value)}
              className="h-9 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-xs text-white focus:border-rose-500/50 focus:outline-none"
            >
              {voiceChannels.length === 0 ? (
                <option value="" className="bg-zinc-950">
                  Sin canales de voz
                </option>
              ) : (
                voiceChannels.map((vc) => (
                  <option key={vc.id} value={vc.id} className="bg-zinc-950">
                    {vc.name}
                  </option>
                ))
              )}
            </select>

            <Link
              href={`/guilds/${guildId}`}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.06] px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver al panel</span>
            </Link>
          </div>
        </aside>

        {/* Center Viewport */}
        <main className="flex flex-1 flex-col min-w-0 min-h-0 overflow-y-auto">
          {/* Top Sticky Search Header */}
          <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#09090d]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
            <form onSubmit={(e) => void runSearch(e)} className="flex flex-1 items-center gap-2 max-w-xl">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar canción, artista o pegar enlace de Spotify / YouTube…"
                  className="h-9 w-full rounded-full border border-white/[0.08] bg-white/[0.05] pl-10 pr-4 text-xs text-white placeholder-zinc-400 focus:border-rose-500/50 focus:bg-white/[0.08] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchInput.trim()}
                className="h-9 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
              >
                {searching ? "Buscando…" : "Buscar"}
              </button>
            </form>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {realtime === "connected" ? "En vivo" : "Conectando…"}
              </span>
              <button
                type="button"
                onClick={() => setTab("nodes")}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:bg-white/[0.08]"
              >
                <Radio className="h-3 w-3 text-rose-400" />
                <span>{nodes.filter((n) => n.online).length} nodos</span>
              </button>
            </div>
          </header>

          {/* Active Stage */}
          <div className="flex-1 space-y-6 p-4 sm:p-6">
            {loading ? (
              <div className="h-56 animate-pulse rounded-3xl bg-[#111117]" />
            ) : (
              <>
                {tab === "home" && (
                  <div className="space-y-6">
                    {/* Ambient Hero Player */}
                    <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-rose-950/40 via-[#111117] to-[#0b0b10] p-6 shadow-2xl">
                      {current?.artworkUrl && (
                        <img
                          src={current.artworkUrl}
                          alt=""
                          aria-hidden
                          className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-20 blur-3xl"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090d]/90 via-[#09090d]/40 to-transparent" />

                      {current ? (
                        <div className="relative z-10 flex flex-col gap-6">
                          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
                            {current.artworkUrl ? (
                              <img
                                src={current.artworkUrl}
                                alt={current.title}
                                className="h-32 w-32 sm:h-36 sm:w-36 shrink-0 rounded-2xl object-cover shadow-2xl ring-1 ring-white/15"
                              />
                            ) : (
                              <div className="flex h-32 w-32 sm:h-36 sm:w-36 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-zinc-600">
                                <Disc3 className="h-14 w-14" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1 text-center sm:text-left">
                              <div className="flex items-center justify-center gap-2 sm:justify-start">
                                <img
                                  src="/obey-v7/materiales-A/reproduccion/motion.gif"
                                  alt=""
                                  className="h-4 w-4 object-contain"
                                />
                                <span className="text-[11px] font-bold uppercase tracking-widest text-rose-400">
                                  Ahora suena
                                </span>
                              </div>
                              <h1 className="mt-2 truncate text-2xl font-black tracking-tight text-white sm:text-4xl">
                                {current.title}
                              </h1>
                              <p className="mt-1 truncate text-sm font-medium text-zinc-300">{current.author}</p>
                              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
                                <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 capitalize text-zinc-200">
                                  {current.sourceName}
                                </span>
                                <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-zinc-300">
                                  {formatMs(elapsedMs)} / {formatMs(totalMs)}
                                </span>
                                {current.requester && (
                                  <span className="text-zinc-400">por @{current.requester}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void sendAction({ action: "shuffle" })}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 hover:bg-white/10 hover:text-white"
                                title="Mezclar"
                              >
                                <Shuffle className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void sendAction({ action: "previous" })}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10"
                                title="Anterior"
                              >
                                <SkipBack className="h-4 w-4 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void sendAction({ action: state?.paused ? "resume" : "pause" })}
                                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform hover:scale-105 active:scale-95"
                                title={state?.paused ? "Reanudar" : "Pausar"}
                              >
                                {state?.paused ? (
                                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                                ) : (
                                  <Pause className="h-5 w-5 fill-current" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void sendAction({ action: "skip" })}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10"
                                title="Siguiente"
                              >
                                <SkipForward className="h-4 w-4 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void sendAction({
                                    action: "loop",
                                    mode: state?.loop === "none" ? "track" : state?.loop === "track" ? "queue" : "none",
                                  })
                                }
                                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                                  state?.loop !== "none" ? "bg-rose-500/20 text-rose-400" : "text-zinc-300 hover:bg-white/10"
                                }`}
                                title={`Bucle: ${state?.loop ?? "none"}`}
                              >
                                {state?.loop === "track" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => void sendAction({ action: "stop" })}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                                title="Detener"
                              >
                                <Square className="h-3.5 w-3.5 fill-current" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => void handleToggleLike(current)}
                              className={`flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs font-medium ${
                                isCurrentLiked
                                  ? "border-rose-500/40 bg-rose-500/20 text-rose-300"
                                  : "border-white/10 bg-white/[0.06] text-zinc-200 hover:bg-white/10"
                              }`}
                            >
                              <Heart className={`h-3.5 w-3.5 ${isCurrentLiked ? "fill-current text-rose-400" : ""}`} />
                              <span>{isCurrentLiked ? "En favoritos" : "Guardar"}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative z-10 flex flex-col items-center justify-center py-8 text-center">
                          <img
                            src="/obey-v7/materiales-A/reproduccion/idle-128.png"
                            alt=""
                            className="mb-3 h-12 w-12 opacity-80"
                          />
                          <h2 className="text-lg font-bold text-white">Nada reproduciéndose ahora</h2>
                          <p className="mt-1 text-xs text-zinc-400">
                            Busca una canción arriba o elige algo de tu historial reciente.
                          </p>
                        </div>
                      )}
                    </section>

                    {/* Recent Server History */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-white">Escuchado recientemente en este servidor</h2>
                        <button
                          type="button"
                          onClick={() => setTab("history")}
                          className="text-xs font-semibold text-zinc-400 hover:text-white"
                        >
                          Ver todo
                        </button>
                      </div>
                      {history.length === 0 ? (
                        <div className="rounded-2xl border border-white/[0.06] bg-[#111117] py-8 text-center text-xs text-zinc-500">
                          Aún no hay historial reciente.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {history.slice(0, 6).map((h, i) => (
                            <div
                              key={`${h.title}-${i}`}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#111117] p-3 hover:border-white/15"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-white">{h.title}</p>
                                <p className="truncate text-xs text-zinc-400">{h.author}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePlay(h.uri || `${h.title} ${h.author}`)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-500"
                              >
                                <Play className="h-3.5 w-3.5 fill-current" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {tab === "search" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {SOURCES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSearchSource(s.id);
                            if (searchInput.trim()) void runSearch(undefined, s.id);
                          }}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                            searchSource === s.id
                              ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                              : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    {searching ? (
                      <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-rose-500" />
                        Buscando pistas…
                      </div>
                    ) : searchResults.length === 0 ? (
                      <div className="rounded-2xl border border-white/[0.06] bg-[#111117] py-14 text-center text-xs text-zinc-400">
                        Escribe una canción o pega un enlace en la barra superior para buscar.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#111117]">
                        {searchResults.map((track, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-white/[0.03]">
                            <div className="flex min-w-0 flex-1 items-center gap-3">
                              {track.artworkUrl ? (
                                <img src={track.artworkUrl} alt={track.title} className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                              ) : (
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-zinc-500">
                                  <Music2 className="h-5 w-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-white">{track.title}</p>
                                <p className="truncate text-xs text-zinc-400">
                                  {track.author} · <span className="font-mono">{formatMs(track.length)}</span> ·{" "}
                                  <span className="capitalize">{track.sourceName}</span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleToggleLike(track)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-zinc-400 hover:text-rose-400"
                              >
                                <Heart className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEnqueue(track.uri ?? `${track.title} ${track.author}`, searchSource)}
                                className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
                              >
                                Encolar
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePlay(track.uri ?? `${track.title} ${track.author}`, searchSource)}
                                className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                              >
                                Reproducir
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === "queue" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-white">Cola de reproducción ({state?.queue.length ?? 0})</h2>
                      {(state?.queue.length ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => void sendAction({ action: "clear" }, "Cola vaciada")}
                          className="rounded-full border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300"
                        >
                          Vaciar cola
                        </button>
                      )}
                    </div>
                    {(state?.queue.length ?? 0) === 0 ? (
                      <div className="rounded-2xl border border-white/[0.06] bg-[#111117] py-14 text-center text-xs text-zinc-400">
                        La cola está vacía.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#111117]">
                        {(state?.queue ?? []).map((track, idx, queue) => {
                          const pos = idx + 1;
                          return (
                            <div key={`${track.uri ?? track.title}-${idx}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <span className="w-6 text-center font-mono text-xs text-zinc-500">{pos}</span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-white">{track.title}</p>
                                  <p className="truncate text-xs text-zinc-400">
                                    {track.author} · {formatMs(track.length)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                {pos > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => void sendAction({ action: "move", from: pos, to: pos - 1 })}
                                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {pos < queue.length && (
                                  <button
                                    type="button"
                                    onClick={() => void sendAction({ action: "move", from: pos, to: pos + 1 })}
                                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void sendAction({ action: "jump", position: pos })}
                                  className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-rose-600 hover:text-white"
                                >
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void sendAction({ action: "remove", position: pos })}
                                  className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-rose-500/20 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {tab === "lyrics" && (
                  <div className="rounded-3xl border border-white/[0.08] bg-[#111117] p-6">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                      <div>
                        <h2 className="text-base font-bold text-white">{current?.title ?? "Sin pista"}</h2>
                        <p className="text-xs text-zinc-400">{current?.author ?? "Reproduce una pista para ver letras"}</p>
                      </div>
                      {lyrics && (
                        <button
                          type="button"
                          onClick={() => {
                            const txt = syncedLines.length > 0 ? syncedLines.map((l) => l.text).join("\n") : lyrics.plain ?? "";
                            void navigator.clipboard.writeText(txt).then(() => {
                              setCopiedLyrics(true);
                              setTimeout(() => setCopiedLyrics(false), 1800);
                            });
                          }}
                          className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                        >
                          {copiedLyrics ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedLyrics ? "Copiado" : "Copiar"}</span>
                        </button>
                      )}
                    </div>
                    <div className="mt-4 max-h-[480px] space-y-2 overflow-y-auto py-4 text-center">
                      {lyricsLoading ? (
                        <p className="py-12 text-xs text-zinc-400">Buscando letra sincronizada…</p>
                      ) : syncedLines.length > 0 ? (
                        syncedLines.map((line, i) => {
                          const active = i === activeLyricIdx;
                          return (
                            <button
                              key={i}
                              ref={active ? activeLineRef : null}
                              type="button"
                              onClick={() => void sendAction({ action: "seek", position: line.ms })}
                              className={`block w-full rounded-xl px-4 py-2 transition-all ${
                                active ? "bg-rose-500/20 text-lg font-bold text-rose-200" : "text-sm text-zinc-400 hover:text-white"
                              }`}
                            >
                              {line.text || "♪ ♪ ♪"}
                            </button>
                          );
                        })
                      ) : lyrics?.plain ? (
                        <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-300">{lyrics.plain}</p>
                      ) : (
                        <p className="py-12 text-xs text-zinc-500">No se encontró letra para esta pista.</p>
                      )}
                    </div>
                  </div>
                )}

                {tab === "likes" && (
                  <div className="space-y-3">
                    <h2 className="text-base font-bold text-white">Tus favoritas ({likes.length})</h2>
                    {likes.length === 0 ? (
                      <div className="rounded-2xl border border-white/[0.06] bg-[#111117] py-14 text-center text-xs text-zinc-400">
                        Aún no has guardado canciones favoritas.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#111117]">
                        {likes.map((l) => (
                          <div key={l.trackId} className="flex items-center justify-between gap-3 px-4 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-white">{l.title}</p>
                              <p className="truncate text-xs text-zinc-400">{l.author}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handlePlay(l.uri || `${l.title} ${l.author}`)}
                              className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                            >
                              Reproducir
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === "playlists" && (
                  <div className="space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!playlistName.trim() || !current) return;
                        void (async () => {
                          try {
                            await api.post(`/guilds/${guildId}/music/player/playlists`, {
                              name: playlistName.trim(),
                              track: {
                                trackId: current.uri ?? current.title,
                                title: current.title,
                                author: current.author,
                                length: current.length,
                                uri: current.uri ?? "",
                                artworkUrl: current.artworkUrl,
                                sourceName: current.sourceName,
                              },
                            });
                            setPlaylistName("");
                            toast.success("Guardado en playlist");
                            await refreshLibrary();
                          } catch {
                            toast.error("No se pudo guardar en la playlist");
                          }
                        })();
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={playlistName}
                        onChange={(e) => setPlaylistName(e.target.value)}
                        placeholder="Guardar pista actual en playlist…"
                        className="h-10 flex-1 rounded-full border border-white/10 bg-[#111117] px-4 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={!playlistName.trim() || !current}
                        className="h-10 rounded-full bg-rose-600 px-5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Guardar
                      </button>
                    </form>

                    {playlists.length === 0 ? (
                      <div className="rounded-2xl border border-white/[0.06] bg-[#111117] py-14 text-center text-xs text-zinc-400">
                        Aún no tienes playlists guardadas.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#111117]">
                        {playlists.map((pl) => (
                          <div key={pl.name} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div>
                              <p className="text-sm font-bold text-white">{pl.name}</p>
                              <p className="text-xs text-zinc-400">{pl.tracks.length} pistas</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {pl.tracks[0] && (
                                <button
                                  type="button"
                                  onClick={() => handlePlay(pl.tracks[0]?.url ?? "")}
                                  className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                                >
                                  Reproducir
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  void api
                                    .delete(`/guilds/${guildId}/music/player/playlists/${encodeURIComponent(pl.name)}`)
                                    .then(() => refreshLibrary());
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === "history" && (
                  <div className="space-y-3">
                    <h2 className="text-base font-bold text-white">Historial completo ({history.length})</h2>
                    <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#111117]">
                      {history.map((h, i) => (
                        <div key={`${h.title}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-white">{h.title}</p>
                            <p className="truncate text-xs text-zinc-400">{h.author}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePlay(h.uri || `${h.title} ${h.author}`)}
                            className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                          >
                            Reproducir
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === "nodes" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-white">Nodos de Audio Lavalink</h2>
                      <button
                        type="button"
                        onClick={() => void refreshNodes()}
                        className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Actualizar</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {nodes.map((node) => (
                        <div key={node.id} className="rounded-2xl border border-white/[0.08] bg-[#111117] p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Server className="h-4 w-4 text-rose-400" />
                              <span className="font-bold text-white">{node.id}</span>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                node.online ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
                              }`}
                            >
                              {node.online ? `${node.latency ?? 0}ms` : "OFFLINE"}
                            </span>
                          </div>
                          {node.stats && (
                            <div className="grid grid-cols-2 gap-2 text-xs text-zinc-400 font-mono">
                              <div className="flex items-center gap-1.5">
                                <Cpu className="h-3.5 w-3.5 text-zinc-500" />
                                <span>CPU {(node.stats.cpu?.systemLoad ?? 0).toFixed(1)}%</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <HardDrive className="h-3.5 w-3.5 text-zinc-500" />
                                <span>{Math.round((node.stats.memory?.used ?? 0) / (1024 * 1024))} MB</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>

        {/* Right Contextual Rail */}
        <aside className="hidden xl:flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-white/[0.06] bg-[#0b0b0f] p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Sparkles className="h-3.5 w-3.5 text-rose-400" />
              Ahora suena
            </span>
          </div>

          {current ? (
            <>
              <div className="overflow-hidden rounded-2xl bg-zinc-900 shadow-2xl">
                {current.artworkUrl ? (
                  <img src={current.artworkUrl} alt={current.title} className="aspect-square w-full object-cover" />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center bg-zinc-900 text-zinc-600">
                    <Disc3 className="h-14 w-14" />
                  </div>
                )}
              </div>
              <div>
                <p className="truncate text-base font-bold text-white">♪ {current.title}</p>
                <p className="truncate text-xs text-zinc-400">{current.author}</p>
              </div>
              {state?.queue[0] && (
                <div className="rounded-2xl bg-white/[0.03] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs text-zinc-400">
                    <span>Siguiente en cola</span>
                    <button type="button" onClick={() => setTab("queue")} className="text-rose-400">
                      Ver cola
                    </button>
                  </div>
                  <p className="truncate text-xs font-semibold text-white">{state.queue[0].title}</p>
                  <p className="truncate text-[11px] text-zinc-500">{state.queue[0].author}</p>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-zinc-500">
              Sala en silencio
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Persistent PlayerDock */}
      <footer className="flex h-20 shrink-0 items-center justify-between gap-4 border-t border-white/[0.08] bg-[#08080c]/95 px-4 backdrop-blur-xl">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:max-w-[280px]">
          {current?.artworkUrl ? (
            <img src={current.artworkUrl} alt={current.title} className="h-12 w-12 shrink-0 rounded-xl object-cover" />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-500">
              <Music2 className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{current ? current.title : "Sin reproducción"}</p>
            <p className="truncate text-xs text-zinc-400">{current?.author ?? "Elige una canción"}</p>
          </div>
        </div>

        <div className="flex max-w-xl flex-1 flex-col items-center gap-1.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void sendAction({ action: "previous" })}
              className="text-zinc-300 hover:text-white"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => void sendAction({ action: state?.paused ? "resume" : "pause" })}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black hover:scale-105"
            >
              {state?.paused ? <Play className="ml-0.5 h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => void sendAction({ action: "skip" })}
              className="text-zinc-300 hover:text-white"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          <div className="flex w-full items-center gap-2 font-mono text-[10px] text-zinc-400">
            <span>{formatMs(elapsedMs)}</span>
            <div onClick={handleScrub} className="group flex h-3 flex-1 cursor-pointer items-center">
              <div className="h-1 w-full rounded-full bg-zinc-800 group-hover:h-1.5">
                <div style={{ width: `${progressPct}%` }} className="h-full rounded-full bg-rose-500" />
              </div>
            </div>
            <span>{formatMs(totalMs)}</span>
          </div>
        </div>

        <div className="hidden items-center gap-3 sm:flex">
          <div className="relative">
            <button
              type="button"
              onClick={() => setFiltersOpen((p) => !p)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-zinc-400 hover:text-white"
              title="Filtros FX"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
            {filtersOpen && (
              <div className="absolute bottom-11 right-0 z-50 w-48 space-y-1 rounded-2xl border border-white/10 bg-zinc-900 p-2 text-xs shadow-2xl">
                {FILTER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      void sendAction({ action: "filter", preset: p.id }, `Filtro: ${p.label}`);
                      setFiltersOpen(false);
                    }}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left text-zinc-300 hover:bg-white/10 hover:text-white"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <VolumeIcon className="h-4 w-4 text-zinc-400" />
            <input
              type="range"
              min={0}
              max={150}
              step={5}
              value={volumeDraft}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolumeDraft(v);
                void sendAction({ action: "volume", percent: v });
              }}
              className="h-1 w-20 cursor-pointer accent-rose-500"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
