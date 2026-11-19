import { type MusicPlayerSnapshot } from "@testify/shared";
import { motion } from "framer-motion";
import {
	ArrowDown,
	ArrowUp,
	Disc3,
	Heart,
	ListMusic,
	Pause,
	Play,
	Radio,
	Repeat,
	Repeat1,
	Search,
	Shuffle,
	SkipBack,
	SkipForward,
	SlidersHorizontal,
	Square,
	Trash2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Refusal } from "@/components/form";
import { Badge, Button, Card } from "@/components/primitives";
import { useChannels } from "@/features/levelling/useLevelling";
import { AudioNodesView } from "@/features/music/components/AudioNodesView";
import { DiscoveryView } from "@/features/music/components/DiscoveryView";
import { LyricsView } from "@/features/music/components/LyricsView";
import { NowPlayingSidePanel } from "@/features/music/components/NowPlayingSidePanel";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { PlayerDock } from "@/features/music/components/PlayerDock";
import { StudioSidebar, type StudioTab } from "@/features/music/components/StudioSidebar";
import { TrackSearchView } from "@/features/music/components/TrackSearchView";
import { WaveformBars } from "@/features/music/components/WaveformBars";
import {
	useAddPlaylistTrack,
	useDeletePlaylist,
	useMusicAction,
	useMusicHistory,
	useMusicLikes,
	useMusicLyrics,
	useMusicNodes,
	useMusicPlayer,
	useMusicPlaylists,
	useToggleMusicLike,
} from "@/features/music/useMusic";
import { ApiError } from "@/lib/api";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1_000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

function nextLoopMode(loop: MusicPlayerSnapshot["loop"]): "none" | "track" | "queue" {
	if (loop === "none") return "track";
	if (loop === "track") return "queue";
	return "none";
}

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

export function LivePlayerCard({
	guildId,
	guildName,
	isDjMode = false,
	onToggleDjMode,
	djSettings,
}: {
	guildId: string;
	guildName?: string | undefined;
	isDjMode?: boolean;
	onToggleDjMode?: (() => void) | undefined;
	djSettings?: ReactNode;
}): React.JSX.Element {
	const { t } = useTranslation();
	const player = useMusicPlayer(guildId);
	const action = useMusicAction(guildId);
	const toggleLike = useToggleMusicLike(guildId);
	const addPlaylistTrack = useAddPlaylistTrack(guildId);
	const deletePlaylist = useDeletePlaylist(guildId);
	const channels = useChannels(guildId);
	const nodesQuery = useMusicNodes(guildId);

	const [tab, setTab] = useState<StudioTab>("home");
	const [query, setQuery] = useState("");
	const [playlistName, setPlaylistName] = useState("");
	const [voiceChannelId, setVoiceChannelId] = useState("");
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [seekingPos, setSeekingPos] = useState<number | null>(null);

	const current = player.data?.current ?? null;
	const lyrics = useMusicLyrics(guildId, current?.title, current?.author);
	const likes = useMusicLikes(guildId, tab === "likes" || current !== null);
	const playlists = useMusicPlaylists(guildId, tab === "playlists");
	const history = useMusicHistory(guildId, tab === "history");

	if (player.isError) {
		const unavailable = player.error instanceof ApiError && player.error.code === "music_unavailable";
		return (
			<div className="p-6">
				<Card>
					<h2 className="text-base font-semibold">{t("music.live.heading")}</h2>
					<p className="text-muted-foreground mt-1 text-sm">
						{unavailable
							? t("music.live.unavailable")
							: player.error instanceof Error
								? player.error.message
								: t("music.live.loadError")}
					</p>
				</Card>
			</div>
		);
	}

	if (player.isPending) {
		return (
			<div className="p-6">
				<Card>
					<h2 className="text-base font-semibold">{t("music.live.heading")}</h2>
					<p className="text-muted-foreground mt-1 text-sm">{t("music.live.connecting")}</p>
				</Card>
			</div>
		);
	}

	const state = player.data;
	const busy = action.isPending;
	const currentId = current ? (current.uri ?? current.title) : "";
	const isLiked = Boolean(
		current && likes.data?.likes.some((item) => item.trackId === currentId || item.uri === current.uri),
	);

	const voiceChannels = (channels.data?.filter((c) => c.kind === "voice") ?? []).map((c) => ({
		id: c.id,
		name: c.name ?? c.id,
	}));

	const submitPlay = (event: React.FormEvent) => {
		event.preventDefault();
		const trimmed = query.trim();
		if (!trimmed) return;
		const channel = voiceChannelId.trim() || state.voiceChannelId || undefined;
		action.mutate(
			{
				action: "play",
				query: trimmed,
				...(channel ? { voiceChannelId: channel } : {}),
			},
			{
				onSuccess: () => setQuery(""),
			},
		);
	};

	const handlePlayTrack = (queryToPlay: string, sourceName?: string) => {
		const channel = voiceChannelId.trim() || state.voiceChannelId || undefined;
		action.mutate({
			action: "play",
			query: queryToPlay,
			...(sourceName ? { source: sourceName } : {}),
			...(channel ? { voiceChannelId: channel } : {}),
		});
	};

	const handleEnqueueTrack = (queryToEnqueue: string, sourceName?: string) => {
		const channel = voiceChannelId.trim() || state.voiceChannelId || undefined;
		action.mutate({
			action: "play",
			query: queryToEnqueue,
			next: false,
			...(sourceName ? { source: sourceName } : {}),
			...(channel ? { voiceChannelId: channel } : {}),
		});
	};

	const totalMs = current?.length ?? 0;
	const elapsedMs = seekingPos !== null ? seekingPos : (current?.elapsed ?? 0);
	const progressPct = totalMs > 0 ? Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100)) : 0;

	const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
		if (totalMs <= 0) return;
		const rect = e.currentTarget.getBoundingClientRect();
		const clickX = e.clientX - rect.left;
		const ratio = Math.max(0, Math.min(1, clickX / rect.width));
		const targetMs = Math.round(ratio * totalMs);
		setSeekingPos(targetMs);
		action.mutate({ action: "seek", position: targetMs });
		setTimeout(() => setSeekingPos(null), 300);
	};

	const nodes = nodesQuery.data?.nodes ?? [];
	const onlineNodesCount = nodes.filter((n) => n.online).length;

	return (
		<div className="flex flex-1 flex-col min-h-0 overflow-hidden bg-[#09090d] text-white">
			{/* Main 3-Column Edge-to-Edge Studio Body */}
			<div className="flex flex-1 flex-col lg:flex-row min-h-0 overflow-hidden">
				{/* Left Rail: Studio Navigation */}
				<StudioSidebar
					guildId={guildId}
					guildName={guildName}
					activeTab={tab}
					onSelectTab={setTab}
					queueLength={state.queueTotal}
					voiceChannels={voiceChannels}
					selectedVoiceId={voiceChannelId || state.voiceChannelId || ""}
					onSelectVoice={(id) => setVoiceChannelId(id)}
					isDjMode={isDjMode}
					onToggleDjMode={onToggleDjMode}
				/>

				{/* Center Viewport */}
				<div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-y-auto">
					{/* Top Sticky Search & Status Header */}
					<header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#09090d]/85 px-6 py-3 backdrop-blur-xl">
						<form onSubmit={submitPlay} className="flex flex-1 items-center gap-2 max-w-xl">
							<div className="relative flex-1">
								<Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
								<input
									type="text"
									value={query}
									onChange={(event) => setQuery(event.target.value)}
									placeholder={t("music.live.queryPlaceholder")}
									aria-label={t("music.live.queryLabel")}
									className="h-9 w-full rounded-full border border-white/[0.08] bg-white/[0.06] pl-10 pr-4 text-xs text-white placeholder-zinc-400 transition-colors focus:border-rose-500/50 focus:bg-white/[0.09] focus:outline-none"
								/>
							</div>
							<Button
								variant="primary"
								type="submit"
								disabled={busy || !query.trim()}
								className="h-9 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
							>
								{t("music.live.play")}
							</Button>
						</form>

						<div className="flex items-center gap-2">
							<span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
								<span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
								{player.realtime === "connected" ? "En vivo" : t("music.live.connecting")}
							</span>

							<button
								type="button"
								onClick={() => setTab("nodes")}
								className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:bg-white/[0.08]"
								title="Ver estado de nodos de audio"
							>
								<Radio className="h-3 w-3 text-rose-400" />
								<span>{onlineNodesCount} nodos</span>
							</button>

							<Badge>{state.status}</Badge>
						</div>
					</header>

					{/* Scrollable Stage */}
					<div className="flex-1 space-y-6 p-6">
						<Refusal error={action.error} />

						{/* Home View: Ambient Hero Player + Discovery */}
						{tab === "home" && (
							<div className="space-y-6">
								<motion.section
									initial={{ opacity: 0, y: 8 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{ duration: 0.25 }}
									className="relative overflow-hidden rounded-card border border-white/[0.08] bg-gradient-to-br from-rose-950/40 via-[#12121a] to-[#0b0b10] p-6 shadow-2xl"
								>
									{/* Blurred Artwork Ambient Backdrop */}
									{current?.artworkUrl && (
										<img
											src={current.artworkUrl}
											alt=""
											aria-hidden="true"
											className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-20 blur-3xl"
										/>
									)}
									<div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090d]/90 via-[#09090d]/40 to-transparent" />

									{current ? (
										<div className="relative z-10 flex flex-col gap-6">
											<div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
												{/* Artwork */}
												<div className="relative shrink-0">
													{current.artworkUrl ? (
														<img
															src={current.artworkUrl}
															alt={current.title}
															className="h-32 w-32 sm:h-36 sm:w-36 rounded-tile object-cover shadow-2xl ring-1 ring-white/15"
														/>
													) : (
														<div className="flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-tile bg-zinc-900/90 text-zinc-500 shadow-2xl ring-1 ring-white/10">
															<PlatformIcon source={current.sourceName} className="h-14 w-14" />
														</div>
													)}
												</div>

												{/* Track Info */}
												<div className="min-w-0 flex-1 text-center sm:text-left">
													<div className="flex items-center justify-center gap-2 sm:justify-start">
														<WaveformBars
															playing={state.status === "playing" && !state.paused}
															barCount={4}
															className="h-4"
														/>
														<span className="text-[11px] font-bold uppercase tracking-widest text-rose-400">
															Ahora suena
														</span>
													</div>

													<h1 className="mt-2 truncate text-2xl font-black tracking-tight text-white sm:text-4xl">
														{current.title}
													</h1>
													<p className="mt-1 truncate text-sm font-medium text-zinc-300">
														{current.author}
													</p>

													<div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
														<span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-0.5 font-medium capitalize text-zinc-200">
															<PlatformIcon source={current.sourceName} className="h-3.5 w-3.5" />
															{current.sourceName}
														</span>
														<span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono text-zinc-300">
															{formatMs(current.elapsed)} / {formatMs(current.length)}
														</span>
														{current.requester && (
															<span className="text-zinc-400">por @{current.requester}</span>
														)}
													</div>
												</div>
											</div>

											{/* Progress Scrubber */}
											<div className="space-y-1">
												<div
													onClick={handleScrub}
													className="group relative flex h-4 w-full cursor-pointer items-center"
												>
													<div className="h-1.5 w-full rounded-full bg-white/15 transition-all group-hover:h-2">
														<div
															style={{ width: `${progressPct}%` }}
															className="relative h-full rounded-full bg-rose-500 transition-all"
														>
															<span className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-md transition-opacity group-hover:opacity-100" />
														</div>
													</div>
												</div>
											</div>

											{/* Clean Icon-First Transport Controls */}
											<div className="flex flex-wrap items-center justify-between gap-3">
												<div className="flex items-center gap-2">
													<button
														type="button"
														disabled={busy || state.queueTotal < 2}
														onClick={() => action.mutate({ action: "shuffle" })}
														aria-label={t("music.live.shuffle")}
														title={t("music.live.shuffle")}
														className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
													>
														<Shuffle className="h-4 w-4" />
													</button>

													<button
														type="button"
														disabled={busy || !current}
														onClick={() => action.mutate({ action: "previous" })}
														aria-label={t("music.live.previous")}
														title={t("music.live.previous")}
														className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
													>
														<SkipBack className="h-4 w-4 fill-current" />
													</button>

													<button
														type="button"
														disabled={busy || !current}
														onClick={() => action.mutate({ action: state.paused ? "resume" : "pause" })}
														aria-label={state.paused ? t("music.live.resume") : t("music.live.pause")}
														title={state.paused ? t("music.live.resume") : t("music.live.pause")}
														className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
													>
														{state.paused ? (
															<Play className="ml-0.5 h-5 w-5 fill-current" />
														) : (
															<Pause className="h-5 w-5 fill-current" />
														)}
													</button>

													<button
														type="button"
														disabled={busy || !current}
														onClick={() => action.mutate({ action: "skip" })}
														aria-label={t("music.live.skip")}
														title={t("music.live.skip")}
														className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
													>
														<SkipForward className="h-4 w-4 fill-current" />
													</button>

													<button
														type="button"
														disabled={busy || state.status === "disconnected"}
														onClick={() => action.mutate({ action: "loop", mode: nextLoopMode(state.loop) })}
														aria-label={t("music.live.loopLabel", { mode: state.loop })}
														title={t("music.live.loopLabel", { mode: state.loop })}
														className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
															state.loop !== "none"
																? "bg-rose-500/20 text-rose-400"
																: "text-zinc-300 hover:bg-white/10 hover:text-white"
														}`}
													>
														{state.loop === "track" ? (
															<Repeat1 className="h-4 w-4" />
														) : (
															<Repeat className="h-4 w-4" />
														)}
													</button>

													<button
														type="button"
														disabled={busy || state.status === "disconnected"}
														onClick={() => action.mutate({ action: "stop" })}
														aria-label={t("music.live.stop")}
														title={t("music.live.stop")}
														className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-rose-500/20 hover:text-rose-400 disabled:opacity-40"
													>
														<Square className="h-3.5 w-3.5 fill-current" />
													</button>
												</div>

												<div className="flex items-center gap-2">
													<button
														type="button"
														disabled={busy}
														onClick={() =>
															toggleLike.mutate({
																trackId: current.uri ?? current.title,
																title: current.title,
																author: current.author,
																uri: current.uri ?? "",
																artworkUrl: current.artworkUrl,
																length: current.length,
																sourceName: current.sourceName,
															})
														}
														aria-label={isLiked ? t("music.live.liked") : t("music.live.like")}
														className={`flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors ${
															isLiked
																? "border-rose-500/40 bg-rose-500/20 text-rose-300"
																: "border-white/10 bg-white/[0.06] text-zinc-200 hover:bg-white/10"
														}`}
													>
														<Heart className={`h-3.5 w-3.5 ${isLiked ? "fill-current text-rose-400" : ""}`} />
														<span>{isLiked ? t("music.live.liked") : t("music.live.like")}</span>
													</button>

													<div className="relative">
														<button
															type="button"
															onClick={() => setFiltersOpen((prev) => !prev)}
															className="flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10"
														>
															<SlidersHorizontal className="h-3.5 w-3.5 text-rose-400" />
															<span>FX</span>
														</button>

														{filtersOpen && (
															<div className="absolute bottom-11 right-0 z-50 w-52 space-y-1 rounded-card border border-white/10 bg-zinc-900 p-2 text-xs shadow-2xl backdrop-blur-xl">
																<div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
																	Efectos de Audio
																</div>
																{FILTER_PRESETS.map((p) => {
																	const active =
																		state.filters?.includes(p.id) ||
																		(p.id === "clear" && (!state.filters || state.filters.length === 0));
																	return (
																		<button
																			key={p.id}
																			type="button"
																			onClick={() => {
																				action.mutate({ action: "filter", preset: p.id });
																				setFiltersOpen(false);
																			}}
																			className={`flex w-full items-center justify-between rounded-chip px-2 py-1 text-left font-medium transition-colors ${
																				active
																					? "bg-rose-500/20 text-rose-300"
																					: "text-zinc-300 hover:bg-white/10 hover:text-white"
																			}`}
																		>
																			<span>{p.label}</span>
																			{active && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
																		</button>
																	);
																})}
															</div>
														)}
													</div>
												</div>
											</div>
										</div>
									) : (
										<div className="relative z-10 flex flex-col items-center justify-center py-8 text-center">
											<div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400">
												<Disc3 className="h-7 w-7" />
											</div>
											<h2 className="text-lg font-bold text-white">{t("music.live.heading")}</h2>
											<p className="mt-1 text-sm text-zinc-300">{t("music.live.nothingPlaying")}</p>
											<p className="mt-1 text-xs text-zinc-500">
												Usa el buscador superior o explora el catálogo para comenzar.
											</p>
										</div>
									)}
								</motion.section>

								<DiscoveryView
									guildId={guildId}
									onPlay={handlePlayTrack}
									onEnqueue={handleEnqueueTrack}
								/>
							</div>
						)}

						{/* Search View */}
						{tab === "search" && (
							<TrackSearchView
								guildId={guildId}
								onPlay={handlePlayTrack}
								onEnqueue={handleEnqueueTrack}
							/>
						)}

						{/* Queue View */}
						{tab === "queue" && (
							<div className="space-y-3">
								<div className="flex items-center justify-between px-1">
									<h2 className="text-base font-bold text-white">
										Cola de reproducción ({state.queue.length})
									</h2>
									{state.queue.length > 0 && (
										<button
											type="button"
											disabled={busy}
											onClick={() => action.mutate({ action: "clear" })}
											className="flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
										>
											<Trash2 className="h-3.5 w-3.5" />
											<span>Vaciar cola</span>
										</button>
									)}
								</div>

								{state.queue.length > 0 ? (
									<div className="divide-y divide-white/[0.04] rounded-card bg-white/[0.02]">
										{state.queue.map((track, idx) => {
											const position = idx + 1;
											const canMoveUp = position > 1;
											const canMoveDown = position < state.queue.length;

											return (
												<div
													key={`${track.uri ?? track.title}-${idx}`}
													className="group flex items-center justify-between gap-3 px-3 py-2 transition-colors hover:bg-white/[0.05]"
												>
													<div className="flex min-w-0 flex-1 items-center gap-3">
														<span className="w-6 shrink-0 text-center font-mono text-xs text-zinc-500 group-hover:text-white">
															{position}
														</span>

														{track.artworkUrl ? (
															<img
																src={track.artworkUrl}
																alt={track.title}
																className="h-10 w-10 shrink-0 rounded-chip object-cover"
																loading="lazy"
															/>
														) : (
															<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-chip bg-zinc-800 text-zinc-500">
																<PlatformIcon source={track.sourceName} className="h-5 w-5" />
															</div>
														)}

														<div className="min-w-0 flex-1">
															<p className="truncate text-sm font-medium text-white group-hover:text-rose-200">
																{track.title}
															</p>
															<div className="flex items-center gap-2 text-xs text-zinc-400">
																<span className="truncate">{track.author}</span>
																<span>·</span>
																<span className="font-mono text-[11px] text-zinc-500">
																	{formatMs(track.length)}
																</span>
																{track.requester && (
																	<span className="text-[11px] text-zinc-500">@{track.requester}</span>
																)}
															</div>
														</div>
													</div>

													<div className="flex shrink-0 items-center gap-1">
														{canMoveUp && (
															<button
																type="button"
																onClick={() => action.mutate({ action: "move", from: position, to: position - 1 })}
																title="Subir"
																className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
															>
																<ArrowUp className="h-3.5 w-3.5" />
															</button>
														)}
														{canMoveDown && (
															<button
																type="button"
																onClick={() => action.mutate({ action: "move", from: position, to: position + 1 })}
																title="Bajar"
																className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
															>
																<ArrowDown className="h-3.5 w-3.5" />
															</button>
														)}
														<button
															type="button"
															onClick={() => action.mutate({ action: "jump", position })}
															title="Reproducir ahora"
															className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 hover:bg-rose-500 hover:text-white"
														>
															<Play className="h-3.5 w-3.5 fill-current" />
														</button>
														<button
															type="button"
															onClick={() => action.mutate({ action: "remove", position })}
															title={t("music.live.remove")}
															className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-rose-500/20 hover:text-rose-400"
														>
															<Trash2 className="h-3.5 w-3.5" />
														</button>
													</div>
												</div>
											);
										})}
									</div>
								) : (
									<Card className="flex flex-col items-center justify-center py-16 text-center">
										<ListMusic className="mb-3 h-10 w-10 text-zinc-600" />
										<p className="text-base font-semibold text-white">{t("music.live.emptyQueue")}</p>
										<p className="mt-1 max-w-sm text-xs text-zinc-500">
											Busca canciones en el catálogo o reproduce recomendaciones para llenar la sala.
										</p>
										<button
											type="button"
											onClick={() => setTab("search")}
											className="mt-4 rounded-full bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
										>
											Explorar catálogo
										</button>
									</Card>
								)}
							</div>
						)}

						{/* Lyrics View */}
						{tab === "lyrics" && (
							<LyricsView
								lyrics={lyrics.data}
								isLoading={lyrics.isPending}
								currentTrack={current}
								elapsedMs={current?.elapsed ?? 0}
								onSeek={(pos) => action.mutate({ action: "seek", position: pos })}
							/>
						)}

						{/* Likes View */}
						{tab === "likes" && (
							<div className="space-y-3">
								<h2 className="px-1 text-base font-bold text-white">
									Canciones favoritas ({likes.data?.likes.length ?? 0})
								</h2>
								{likes.data && likes.data.likes.length > 0 ? (
									<div className="divide-y divide-white/[0.04] rounded-card bg-white/[0.02]">
										{likes.data.likes.map((like) => (
											<div
												key={like.trackId}
												className="flex items-center justify-between gap-3 px-3 py-2 transition-colors hover:bg-white/[0.05]"
											>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-medium text-white">{like.title}</p>
													<p className="truncate text-xs text-zinc-400">{like.author}</p>
												</div>
												<button
													type="button"
													disabled={busy}
													onClick={() => handlePlayTrack(like.uri ?? `${like.title} ${like.author}`)}
													className="flex h-8 items-center gap-1 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
												>
													<Play className="h-3 w-3 fill-current" />
													<span>{t("music.live.play")}</span>
												</button>
											</div>
										))}
									</div>
								) : (
									<Card className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
										<Heart className="mb-2 h-7 w-7 text-zinc-600" />
										<p className="text-sm font-medium text-zinc-400">{t("music.live.likesEmpty")}</p>
									</Card>
								)}
							</div>
						)}

						{/* Playlists View */}
						{tab === "playlists" && (
							<div className="space-y-4">
								<form
									onSubmit={(e) => {
										e.preventDefault();
										const trimmed = playlistName.trim();
										if (!trimmed || !current) return;
										addPlaylistTrack.mutate(
											{
												name: trimmed,
												track: {
													trackId: current.uri ?? current.title,
													title: current.title,
													author: current.author,
													length: current.length,
													uri: current.uri ?? "",
													artworkUrl: current.artworkUrl,
													sourceName: current.sourceName,
												},
											},
											{ onSuccess: () => setPlaylistName("") },
										);
									}}
									className="flex flex-col gap-2 sm:flex-row"
								>
									<input
										type="text"
										value={playlistName}
										onChange={(e) => setPlaylistName(e.target.value)}
										placeholder={t("music.live.playlistPlaceholder")}
										aria-label={t("music.live.playlistNameLabel")}
										className="h-10 flex-1 rounded-full border border-white/10 bg-white/[0.05] px-4 text-sm text-white placeholder-zinc-500 focus:border-rose-500/50 focus:outline-none"
									/>
									<button
										type="submit"
										disabled={!playlistName.trim() || !current}
										className="h-10 rounded-full bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
									>
										{t("music.live.savePlaylist")}
									</button>
								</form>

								{playlists.data && playlists.data.playlists.length > 0 ? (
									<div className="divide-y divide-white/[0.04] rounded-card bg-white/[0.02]">
										{playlists.data.playlists.map((pl) => (
											<div
												key={pl.name}
												className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.05]"
											>
												<div>
													<p className="text-sm font-semibold text-white">{pl.name}</p>
													<p className="text-xs text-zinc-400">
														{t("music.live.playlistTracksCount", { name: pl.name, count: pl.tracks.length })}
													</p>
												</div>
												<div className="flex items-center gap-2">
													{pl.tracks[0] && (
														<button
															type="button"
															disabled={busy}
															onClick={() => handlePlayTrack(pl.tracks[0]?.url ?? "")}
															className="flex h-8 items-center gap-1 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
														>
															<Play className="h-3 w-3 fill-current" />
															<span>{t("music.live.playFirst")}</span>
														</button>
													)}
													<button
														type="button"
														disabled={busy}
														onClick={() => deletePlaylist.mutate(pl.name)}
														className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
													>
														<Trash2 className="h-3.5 w-3.5" />
													</button>
												</div>
											</div>
										))}
									</div>
								) : (
									<Card className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
										<p className="text-sm font-medium text-zinc-400">{t("music.live.playlistsEmpty")}</p>
									</Card>
								)}
							</div>
						)}

						{/* History View */}
						{tab === "history" && (
							<div className="space-y-3">
								<h2 className="px-1 text-base font-bold text-white">
									Historial de reproducción ({history.data?.history.length ?? 0})
								</h2>
								{history.data && history.data.history.length > 0 ? (
									<div className="divide-y divide-white/[0.04] rounded-card bg-white/[0.02]">
										{history.data.history.map((entry, idx) => (
											<div
												key={`${entry.title}-${idx}`}
												className="flex items-center justify-between gap-3 px-3 py-2 transition-colors hover:bg-white/[0.05]"
											>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-medium text-white">{entry.title}</p>
													<p className="truncate text-xs text-zinc-400">{entry.author}</p>
												</div>
												<button
													type="button"
													disabled={busy}
													onClick={() => handlePlayTrack(entry.uri ?? `${entry.title} ${entry.author}`)}
													className="flex h-8 items-center gap-1 rounded-full bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
												>
													<Play className="h-3 w-3 fill-current" />
													<span>{t("music.live.play")}</span>
												</button>
											</div>
										))}
									</div>
								) : (
									<Card className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
										<p className="text-sm font-medium text-zinc-400">{t("music.live.historyEmpty")}</p>
									</Card>
								)}
							</div>
						)}

						{/* Nodes View */}
						{tab === "nodes" && <AudioNodesView guildId={guildId} />}

						{/* DJ & Access Settings (collapsible drawer at bottom) */}
						{djSettings && <div className="border-t border-white/[0.06] pt-4">{djSettings}</div>}
					</div>
				</div>

				{/* Right Rail: Now Playing Context */}
				<NowPlayingSidePanel
					state={state}
					lyrics={lyrics.data}
					isLiked={isLiked}
					onToggleLike={() =>
						current &&
						toggleLike.mutate({
							trackId: current.uri ?? current.title,
							title: current.title,
							author: current.author,
							uri: current.uri ?? "",
							artworkUrl: current.artworkUrl,
							length: current.length,
							sourceName: current.sourceName,
						})
					}
					onOpenLyrics={() => setTab("lyrics")}
					onOpenQueue={() => setTab("queue")}
				/>
			</div>

			{/* Bottom Persistent Player Dock */}
			<PlayerDock
				state={state}
				onPlayPause={() => action.mutate({ action: state.paused ? "resume" : "pause" })}
				onSkip={() => action.mutate({ action: "skip" })}
				onPrevious={() => action.mutate({ action: "previous" })}
				onReplay={() => action.mutate({ action: "seek", position: 0 })}
				onShuffle={() => action.mutate({ action: "shuffle" })}
				onLoop={() => action.mutate({ action: "loop", mode: nextLoopMode(state.loop) })}
				onVolume={(val) => action.mutate({ action: "volume", percent: val })}
				onSeek={(pos) => action.mutate({ action: "seek", position: pos })}
				onFilter={(preset) => action.mutate({ action: "filter", preset })}
				onToggleLyrics={() => setTab(tab === "lyrics" ? "home" : "lyrics")}
				onToggleQueue={() => setTab(tab === "queue" ? "home" : "queue")}
				onToggleLike={() =>
					current &&
					toggleLike.mutate({
						trackId: current.uri ?? current.title,
						title: current.title,
						author: current.author,
						uri: current.uri ?? "",
						artworkUrl: current.artworkUrl,
						length: current.length,
						sourceName: current.sourceName,
					})
				}
				isLiked={isLiked}
				activeTab={tab}
			/>
		</div>
	);
}
