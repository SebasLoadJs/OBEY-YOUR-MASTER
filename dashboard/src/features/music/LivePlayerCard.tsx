import { type MusicPlayerSnapshot } from "@testify/shared";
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
	Trash2,
} from "lucide-react";
import { useState } from "react";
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
	isDjMode = false,
	onToggleDjMode,
}: {
	guildId: string;
	isDjMode?: boolean;
	onToggleDjMode?: () => void;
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
			<Card className="mb-6">
				<h2 className="text-base font-semibold">{t("music.live.heading")}</h2>
				<p className="text-muted-foreground mt-1 text-sm">
					{unavailable
						? t("music.live.unavailable")
						: player.error instanceof Error
							? player.error.message
							: t("music.live.loadError")}
				</p>
			</Card>
		);
	}

	if (player.isPending) {
		return (
			<Card className="mb-6">
				<h2 className="text-base font-semibold">{t("music.live.heading")}</h2>
				<p className="text-muted-foreground mt-1 text-sm">{t("music.live.connecting")}</p>
			</Card>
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
		<div className="mb-6 flex flex-col gap-4">
			{/* Top Studio Bar */}
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-tile border border-white/10 bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 p-4 shadow-xl backdrop-blur-md">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-card bg-rose-500/10 text-rose-500 shadow-inner">
						<Radio className="h-5 w-5" />
					</div>
					<div>
						<div className="flex items-center gap-2">
							<h2 className="text-base font-bold text-white tracking-tight">{t("music.live.heading")}</h2>
							<span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
								<span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
								{player.realtime === "connected" ? "En vivo" : t("music.live.connecting")}
							</span>
						</div>
						<p className="text-xs text-zinc-400">
							{t("music.live.sessionMeta", { session: state.sessionId.slice(0, 8), revision: state.revision })}
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					{/* Node Telemetry Pill */}
					<button
						type="button"
						onClick={() => setTab("nodes")}
						className="flex items-center gap-2 rounded-card border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-mono text-zinc-300 hover:bg-white/10"
						title="Ver estado de servidores Lavalink"
					>
						<span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
						<span>{onlineNodesCount} nodos audio</span>
					</button>

					<Badge>{state.status}</Badge>
				</div>
			</div>

			{/* Refusal error if any */}
			<Refusal error={action.error} />

			{/* 3-Column Studio Workspace */}
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
				{/* Column 1: Studio Sidebar Navigation */}
				<div className="lg:col-span-3">
					<StudioSidebar
						guildId={guildId}
						activeTab={tab}
						onSelectTab={setTab}
						queueLength={state.queueTotal}
						voiceChannels={voiceChannels}
						selectedVoiceId={voiceChannelId || state.voiceChannelId || ""}
						onSelectVoice={(id) => {
							setVoiceChannelId(id);
						}}
						isDjMode={isDjMode}
						onToggleDjMode={onToggleDjMode}
					/>
				</div>

				{/* Column 2: Central Active Stage */}
				<main className="min-w-0 lg:col-span-6 space-y-4">
					{/* When on Home: Hero Player Card + Discovery Feed */}
					{tab === "home" && (
						<div className="space-y-4">
							<Card className="relative overflow-hidden border border-white/10 bg-gradient-to-br from-zinc-900/90 via-[#0d0d12]/95 to-zinc-950/95 shadow-2xl backdrop-blur-xl">
								{/* Ambient Glow */}
								{current?.artworkUrl && (
									<div
										aria-hidden="true"
										className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-rose-600/15 blur-3xl"
									/>
								)}

								{current ? (
									<div className="relative z-10 flex flex-col gap-4">
										<div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
											{/* Track Artwork */}
											<div className="relative group shrink-0">
												{current.artworkUrl ? (
													<img
														src={current.artworkUrl}
														alt={current.title}
														className="h-28 w-28 rounded-tile object-cover shadow-2xl ring-1 ring-white/15"
													/>
												) : (
													<div className="flex h-28 w-28 items-center justify-center rounded-tile bg-zinc-800 text-zinc-500 shadow-2xl ring-1 ring-white/10">
														<PlatformIcon source={current.sourceName} className="h-12 w-12" />
													</div>
												)}
												<div className="absolute bottom-2 right-2 rounded-card bg-black/60 p-1 backdrop-blur-md">
													<PlatformIcon source={current.sourceName} className="h-4 w-4 text-white" />
												</div>
											</div>

											{/* Track Metadata & Equalizer */}
											<div className="min-w-0 flex-1 text-center sm:text-left">
												<div className="flex items-center justify-center sm:justify-start gap-2">
													<WaveformBars playing={state.status === "playing" && !state.paused} barCount={4} className="h-4" />
													<span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
														Ahora Suena
													</span>
												</div>

												<h3 className="mt-1 truncate text-lg sm:text-xl font-bold text-white tracking-tight">
													{current.title}
												</h3>
												<p className="truncate text-sm text-zinc-400 mt-0.5">{current.author}</p>

												<div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
													<span className="font-mono text-zinc-400 bg-white/5 px-2 py-0.5 rounded-chip border border-white/5">
														{formatMs(current.elapsed)} / {formatMs(current.length)}
													</span>
													<span className="capitalize text-zinc-400 bg-white/5 px-2 py-0.5 rounded-chip border border-white/5">
														{current.sourceName}
													</span>
													{current.requester && (
														<span className="text-zinc-500 text-[11px]">
															por @{current.requester}
														</span>
													)}
												</div>
											</div>

											{/* Like Button */}
											<div className="shrink-0">
												<Button
													variant={isLiked ? "primary" : "secondary"}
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
													title={isLiked ? t("music.live.liked") : t("music.live.like")}
													className="rounded-chip"
												>
													<Heart className={`h-4 w-4 mr-1 ${isLiked ? "fill-current text-rose-500" : ""}`} />
													<span>{isLiked ? t("music.live.liked") : t("music.live.like")}</span>
												</Button>
											</div>
										</div>

										{/* Progress Scrubber */}
										<div className="mt-2 space-y-1">
											<div
												onClick={handleScrub}
												className="group relative flex h-4 w-full cursor-pointer items-center"
											>
												<div className="h-2 w-full rounded-full bg-zinc-800 transition-all group-hover:h-2.5">
													<div
														style={{ width: `${progressPct}%` }}
														className="h-full rounded-full bg-rose-600 relative transition-all"
													>
														<span className="absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full bg-white opacity-0 shadow-md group-hover:opacity-100 transition-opacity" />
													</div>
												</div>
											</div>
											<div className="flex justify-between text-[11px] font-mono text-zinc-500">
												<span>{formatMs(elapsedMs)}</span>
												<span>{formatMs(totalMs)}</span>
											</div>
										</div>

										{/* Transport Action Controls */}
										<div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
											<div className="flex flex-wrap items-center gap-2">
												<Button
													variant="secondary"
													disabled={busy || !current}
													onClick={() => action.mutate({ action: "previous" })}
												>
													<SkipBack className="h-4 w-4 mr-1" />
													{t("music.live.previous")}
												</Button>

												<Button
													variant="primary"
													disabled={busy || !current}
													onClick={() => action.mutate({ action: state.paused ? "resume" : "pause" })}
													className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-5"
												>
													{state.paused ? (
														<>
															<Play className="h-4 w-4 fill-current mr-1" />
															{t("music.live.resume")}
														</>
													) : (
														<>
															<Pause className="h-4 w-4 fill-current mr-1" />
															{t("music.live.pause")}
														</>
													)}
												</Button>

												<Button
													variant="secondary"
													disabled={busy || !current}
													onClick={() => action.mutate({ action: "skip" })}
												>
													<SkipForward className="h-4 w-4 mr-1" />
													{t("music.live.skip")}
												</Button>

												<Button
													variant="secondary"
													disabled={busy || state.status === "disconnected"}
													onClick={() => action.mutate({ action: "loop", mode: nextLoopMode(state.loop) })}
												>
													{state.loop === "track" ? (
														<Repeat1 className="h-4 w-4 mr-1 text-rose-400" />
													) : (
														<Repeat className="h-4 w-4 mr-1" />
													)}
													{t("music.live.loopLabel", { mode: state.loop })}
												</Button>

												<Button
													variant="secondary"
													disabled={busy || state.queueTotal < 2}
													onClick={() => action.mutate({ action: "shuffle" })}
												>
													<Shuffle className="h-4 w-4 mr-1" />
													{t("music.live.shuffle")}
												</Button>

												<Button
													variant="destructive"
													disabled={busy || state.status === "disconnected"}
													onClick={() => action.mutate({ action: "stop" })}
												>
													{t("music.live.stop")}
												</Button>
											</div>

											{/* Audio Filters Preset Dropdown */}
											<div className="relative">
												<button
													type="button"
													onClick={() => setFiltersOpen((prev) => !prev)}
													className="flex items-center gap-2 rounded-card border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
												>
													<SlidersHorizontal className="h-3.5 w-3.5 text-rose-400" />
													<span>Filtros / FX</span>
												</button>

												{filtersOpen && (
													<div className="absolute right-0 bottom-10 z-50 w-52 rounded-card border border-white/10 bg-zinc-900 p-2 shadow-2xl backdrop-blur-xl space-y-1 text-xs">
														<div className="px-2 py-1 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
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
																	className={`flex w-full items-center justify-between rounded-chip px-2.5 py-1.5 text-left font-medium transition-colors ${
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
								) : (
									<div className="flex flex-col items-center justify-center py-10 text-center">
										<div className="flex h-16 w-16 items-center justify-center rounded-tile bg-white/5 text-zinc-600 mb-3">
											<Disc3 className="h-8 w-8" />
										</div>
										<p className="text-muted-foreground text-sm">{t("music.live.nothingPlaying")}</p>
										<p className="mt-1 text-xs text-zinc-500">
											Escribe una canción abajo o explora el catálogo para comenzar.
										</p>
									</div>
								)}

								{/* Quick Play Input Form */}
								<form onSubmit={submitPlay} className="mt-4 flex flex-col sm:flex-row gap-2 border-t border-white/10 pt-4">
									<input
										type="text"
										value={query}
										onChange={(event) => setQuery(event.target.value)}
										placeholder={t("music.live.queryPlaceholder")}
										aria-label={t("music.live.queryLabel")}
										className="flex-1 rounded-card border border-white/10 bg-zinc-900/80 px-3 py-2 text-sm text-white placeholder-zinc-500 shadow-inner focus:border-rose-500/50 focus:outline-none"
									/>
									<Button variant="primary" type="submit" disabled={busy || !query.trim()} className="bg-rose-600 hover:bg-rose-500 text-white font-semibold">
										<Search className="h-4 w-4 mr-1" />
										{t("music.live.play")}
									</Button>
								</form>
							</Card>

							{/* Discovery Feed */}
							<DiscoveryView
								guildId={guildId}
								onPlay={handlePlayTrack}
								onEnqueue={handleEnqueueTrack}
							/>
						</div>
					)}

					{/* When on Search */}
					{tab === "search" && (
						<TrackSearchView
							guildId={guildId}
							onPlay={handlePlayTrack}
							onEnqueue={handleEnqueueTrack}
						/>
					)}

					{/* When on Queue */}
					{tab === "queue" && (
						<div className="space-y-4">
							<div className="flex items-center justify-between px-1">
								<h3 className="text-sm font-bold text-white">Cola de reproducción ({state.queue.length})</h3>
								{state.queue.length > 0 && (
									<Button
										variant="destructive"
										disabled={busy}
										onClick={() => action.mutate({ action: "clear" })}
										className="rounded-chip text-xs"
									>
										<Trash2 className="h-3.5 w-3.5 mr-1" />
										Vaciar cola
									</Button>
								)}
							</div>

							{state.queue.length > 0 ? (
								<div className="grid gap-2">
									{state.queue.map((track, idx) => {
										const position = idx + 1;
										const canMoveUp = position > 1;
										const canMoveDown = position < state.queue.length;

										return (
											<div
												key={`${track.uri ?? track.title}-${idx}`}
												className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-2.5 transition-all hover:border-white/15 hover:bg-zinc-800/80"
											>
												<div className="flex min-w-0 flex-1 items-center gap-3">
													<span className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-semibold text-zinc-500 group-hover:text-zinc-300">
														#{position}
													</span>

													{track.artworkUrl ? (
														<img
															src={track.artworkUrl}
															alt={track.title}
															className="h-10 w-10 shrink-0 rounded-tile object-cover shadow"
															loading="lazy"
														/>
													) : (
														<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile bg-zinc-800 text-zinc-500">
															<PlatformIcon source={track.sourceName} className="h-5 w-5" />
														</div>
													)}

													<div className="min-w-0 flex-1">
														<h4 className="truncate text-sm font-medium text-white group-hover:text-rose-200">
															{track.title}
														</h4>
														<div className="flex items-center gap-2 text-xs text-zinc-400">
															<span className="truncate">{track.author}</span>
															<span>·</span>
															<span className="font-mono text-[11px] text-zinc-500">
																{formatMs(track.length)}
															</span>
															{track.requester && (
																<span className="rounded-chip bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
																	por @{track.requester}
																</span>
															)}
														</div>
													</div>
												</div>

												<div className="flex items-center gap-1 shrink-0">
													{canMoveUp && (
														<button
															type="button"
															onClick={() => action.mutate({ action: "move", from: position, to: position - 1 })}
															title="Subir en la cola"
															className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
														>
															<ArrowUp className="h-3.5 w-3.5" />
														</button>
													)}

													{canMoveDown && (
														<button
															type="button"
															onClick={() => action.mutate({ action: "move", from: position, to: position + 1 })}
															title="Bajar en la cola"
															className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
														>
															<ArrowDown className="h-3.5 w-3.5" />
														</button>
													)}

													<button
														type="button"
														onClick={() => action.mutate({ action: "jump", position })}
														title="Saltar a esta canción"
														className="flex h-8 items-center gap-1 rounded-chip border border-white/10 bg-white/5 px-2 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
													>
														<Play className="h-3 w-3 fill-current" />
														<span className="hidden sm:inline">Saltar</span>
													</button>

													<button
														type="button"
														onClick={() => action.mutate({ action: "remove", position })}
														title={t("music.live.remove")}
														className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
													>
														<Trash2 className="h-4 w-4" />
													</button>
												</div>
											</div>
										);
									})}
								</div>
							) : (
								<Card className="flex flex-col items-center justify-center py-16 text-center">
									<ListMusic className="mb-3 h-10 w-10 text-zinc-600" />
									<h4 className="text-base font-semibold text-white">
										{t("music.live.emptyQueue")}
									</h4>
									<p className="mt-1 max-w-sm text-xs text-zinc-500">
										Busca canciones en el catálogo o reproduce recomendaciones para llenar la sala musical.
									</p>
									<Button
										variant="primary"
										onClick={() => setTab("search")}
										className="mt-4 rounded-tile"
									>
										Explorar catálogo
									</Button>
								</Card>
							)}
						</div>
					)}

					{/* When on Lyrics */}
					{tab === "lyrics" && (
						<LyricsView
							lyrics={lyrics.data}
							isLoading={lyrics.isPending}
							currentTrack={current}
							elapsedMs={current?.elapsed ?? 0}
							onSeek={(pos) => action.mutate({ action: "seek", position: pos })}
						/>
					)}

					{/* When on Likes */}
					{tab === "likes" && (
						<div className="space-y-3">
							<div className="flex items-center justify-between px-1">
								<h3 className="text-sm font-bold text-white">Canciones favoritas ({likes.data?.likes.length ?? 0})</h3>
							</div>

							{likes.data && likes.data.likes.length > 0 ? (
								<div className="grid gap-2">
									{likes.data.likes.map((like) => (
										<div
											key={like.trackId}
											className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-2.5 transition-all hover:border-white/15 hover:bg-zinc-800/80"
										>
											<div className="min-w-0 flex-1">
												<h4 className="truncate text-sm font-medium text-white group-hover:text-rose-200">
													{like.title}
												</h4>
												<p className="truncate text-xs text-zinc-400">{like.author}</p>
											</div>

											<div className="flex items-center gap-2">
												<Button
													variant="primary"
													disabled={busy}
													onClick={() => handlePlayTrack(like.uri ?? `${like.title} ${like.author}`)}
													className="rounded-chip text-xs"
												>
													<Play className="h-3.5 w-3.5 fill-current mr-1" />
													{t("music.live.play")}
												</Button>
											</div>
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

					{/* When on Playlists */}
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
								className="flex flex-col sm:flex-row gap-2"
							>
								<input
									type="text"
									value={playlistName}
									onChange={(e) => setPlaylistName(e.target.value)}
									placeholder={t("music.live.playlistPlaceholder")}
									aria-label={t("music.live.playlistNameLabel")}
									className="flex-1 rounded-card border border-white/10 bg-zinc-900/80 px-3 py-2 text-sm text-white placeholder-zinc-500 shadow-inner focus:border-rose-500/50 focus:outline-none"
								/>
								<Button variant="primary" type="submit" disabled={!playlistName.trim() || !current}>
									{t("music.live.savePlaylist")}
								</Button>
							</form>

							{playlists.data && playlists.data.playlists.length > 0 ? (
								<div className="grid gap-2">
									{playlists.data.playlists.map((pl) => (
										<div
											key={pl.name}
											className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-3 transition-all hover:border-white/15 hover:bg-zinc-800/80"
										>
											<div>
												<h4 className="text-sm font-semibold text-white">{pl.name}</h4>
												<p className="text-xs text-zinc-400">
													{t("music.live.playlistTracksCount", { name: pl.name, count: pl.tracks.length })}
												</p>
											</div>

											<div className="flex items-center gap-2">
												{pl.tracks[0] && (
													<Button
														variant="primary"
														disabled={busy}
														onClick={() => handlePlayTrack(pl.tracks[0]?.url ?? "")}
														className="rounded-chip text-xs"
													>
														<Play className="h-3.5 w-3.5 fill-current mr-1" />
														{t("music.live.playFirst")}
													</Button>
												)}
												<Button
													variant="destructive"
													disabled={busy}
													onClick={() => deletePlaylist.mutate(pl.name)}
													className="rounded-chip text-xs"
												>
													<Trash2 className="h-3.5 w-3.5" />
												</Button>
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

					{/* When on History */}
					{tab === "history" && (
						<div className="space-y-3">
							<div className="flex items-center justify-between px-1">
								<h3 className="text-sm font-bold text-white">Historial de reproducción ({history.data?.history.length ?? 0})</h3>
							</div>

							{history.data && history.data.history.length > 0 ? (
								<div className="grid gap-2">
									{history.data.history.map((entry, idx) => (
										<div
											key={`${entry.title}-${idx}`}
											className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-2.5 transition-all hover:border-white/15 hover:bg-zinc-800/80"
										>
											<div className="min-w-0 flex-1">
												<h4 className="truncate text-sm font-medium text-white group-hover:text-rose-200">
													{entry.title}
												</h4>
												<p className="truncate text-xs text-zinc-400">{entry.author}</p>
											</div>

											<Button
												variant="secondary"
												disabled={busy}
												onClick={() => handlePlayTrack(entry.uri ?? `${entry.title} ${entry.author}`)}
												className="rounded-chip text-xs"
											>
												<Play className="h-3.5 w-3.5 fill-current mr-1" />
												{t("music.live.play")}
											</Button>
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

					{/* When on Nodes */}
					{tab === "nodes" && <AudioNodesView guildId={guildId} />}
				</main>

				{/* Column 3: Now Playing Contextual Side Panel */}
				<div className="lg:col-span-3">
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
			</div>

			{/* Sticky Persistent Player Dock */}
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
