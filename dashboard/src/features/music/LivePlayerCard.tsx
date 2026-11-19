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
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Refusal } from "@/components/form";
import { Badge, Button, Card } from "@/components/primitives";
import { useChannels } from "@/features/levelling/useLevelling";
import { AudioNodesView } from "@/features/music/components/AudioNodesView";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { PlayerDock } from "@/features/music/components/PlayerDock";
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

type PlayerTab = "queue" | "search" | "lyrics" | "likes" | "playlists" | "history" | "nodes";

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

function activeLyricIndex(lines: { ms: number; text: string }[], elapsed: number): number {
	let active = -1;
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (line && line.ms <= elapsed) active = i;
	}
	return active;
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

export function LivePlayerCard({ guildId }: { guildId: string }): React.JSX.Element {
	const { t } = useTranslation();
	const player = useMusicPlayer(guildId);
	const action = useMusicAction(guildId);
	const toggleLike = useToggleMusicLike(guildId);
	const addPlaylistTrack = useAddPlaylistTrack(guildId);
	const deletePlaylist = useDeletePlaylist(guildId);
	const channels = useChannels(guildId);
	const nodesQuery = useMusicNodes(guildId);

	const [tab, setTab] = useState<PlayerTab>("queue");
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

	const voiceChannels = channels.data?.filter((c) => c.kind === "voice") ?? [];
	const activeVoiceChannel = voiceChannels.find((c) => c.id === state.voiceChannelId);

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

	const activeLine = lyrics.data?.synced ? activeLyricIndex(lyrics.data.lines, current?.elapsed ?? 0) : -1;

	return (
		<div className="mb-6 space-y-4">
			{/* Top Studio Header Banner */}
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
					{/* Voice Channel Picker / Status */}
					{voiceChannels.length > 0 ? (
						<div className="flex items-center gap-2 rounded-card border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
							<span className="text-zinc-500">Canal:</span>
							<select
								aria-label="Seleccionar canal de voz"
								value={voiceChannelId || state.voiceChannelId || ""}
								onChange={(e) => setVoiceChannelId(e.target.value)}
								className="bg-transparent font-medium text-white focus:outline-none cursor-pointer"
							>
								<option value="" className="bg-zinc-900 text-zinc-400">
									{state.voiceChannelId ? `Canal actual (${activeVoiceChannel?.name ?? state.voiceChannelId})` : "Seleccionar canal de voz…"}
								</option>
								{voiceChannels.map((c) => (
									<option key={c.id} value={c.id} className="bg-zinc-900 text-white">
										{c.name}
									</option>
								))}
							</select>
						</div>
					) : null}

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

			{/* Center Hero Player Card */}
			<Card className="relative overflow-hidden border border-white/10 bg-gradient-to-br from-zinc-900/90 via-[#0d0d12]/95 to-zinc-950/95 shadow-2xl backdrop-blur-xl">
				{/* Ambient Glow Backdrop */}
				{current?.artworkUrl && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-rose-600/15 blur-3xl"
					/>
				)}

				{current ? (
					<div className="relative z-10 flex flex-col gap-4">
						<div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
							{/* Track Artwork with Neon Edge */}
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

								{/* Badges / Extras */}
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
									disabled={toggleLike.isPending}
									onClick={() =>
										toggleLike.mutate({
											trackId: currentId,
											uri: current.uri ?? "",
											title: current.title,
											author: current.author,
											artworkUrl: current.artworkUrl,
											length: current.length,
											sourceName: current.sourceName,
										})
									}
									className="flex items-center gap-2"
								>
									<Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
									<span>{isLiked ? t("music.live.liked") : t("music.live.like")}</span>
								</Button>
							</div>
						</div>

						{/* Scrubber Progress Bar */}
						<div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
							<span>{formatMs(elapsedMs)}</span>
							<div
								onClick={handleScrub}
								className="group relative flex h-5 flex-1 items-center cursor-pointer"
								title="Click para saltar en la canción"
							>
								<div className="h-2 w-full rounded-full bg-zinc-800 transition-all group-hover:h-2.5">
									<div
										style={{ width: `${progressPct}%` }}
										className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-600 relative transition-all"
									>
										<span className="absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full bg-white opacity-0 shadow-lg group-hover:opacity-100 transition-opacity" />
									</div>
								</div>
							</div>
							<span>{formatMs(totalMs)}</span>
						</div>

						{/* Primary Transport Controls */}
						<div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-4">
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
					<div className="py-8 text-center space-y-2">
						<Disc3 className="mx-auto h-12 w-12 text-zinc-600 animate-spin" />
						<p className="text-muted-foreground text-sm">{t("music.live.nothingPlaying")}</p>
						<p className="text-xs text-zinc-500 max-w-sm mx-auto">
							Escribe el nombre de una canción o pega un enlace abajo para empezar a sonar en la sala.
						</p>
					</div>
				)}

				{/* Quick Play Input Bar */}
				<form onSubmit={submitPlay} className="mt-4 flex flex-wrap gap-2 border-t border-white/5 pt-4">
					<label className="sr-only" htmlFor="music-play-query">
						{t("music.live.queryLabel")}
					</label>
					<div className="relative min-w-[200px] flex-1">
						<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
						<input
							id="music-play-query"
							type="text"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder={t("music.live.queryPlaceholder")}
							className="h-10 w-full rounded-field border border-white/10 bg-zinc-950/80 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
						/>
					</div>

					{!state.voiceChannelId ? (
						<>
							<label className="sr-only" htmlFor="music-voice-channel">
								{t("music.live.voiceChannelLabel")}
							</label>
							<input
								id="music-voice-channel"
								type="text"
								value={voiceChannelId}
								onChange={(e) => setVoiceChannelId(e.target.value)}
								placeholder={t("music.live.voiceChannelLabel")}
								className="h-10 w-44 rounded-field border border-white/10 bg-zinc-950/80 px-3 text-sm text-white placeholder-zinc-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
							/>
						</>
					) : null}

					<Button
						type="submit"
						disabled={busy || query.trim().length === 0}
						className="h-10 bg-rose-600 hover:bg-rose-500 text-white font-semibold"
					>
						{t("music.live.play")}
					</Button>
				</form>
			</Card>

			{/* Studio Tabs Navigation */}
			<div
				role="tablist"
				aria-label={t("music.live.tabsLabel")}
				className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3"
			>
				{(["queue", "search", "lyrics", "likes", "playlists", "history", "nodes"] as const).map((item) => {
					const isActive = tab === item;
					return (
						<Button
							key={item}
							role="tab"
							aria-selected={isActive}
							variant={isActive ? "primary" : "ghost"}
							onClick={() => setTab(item)}
							className={`h-9 rounded-card px-3.5 text-xs font-semibold transition-all ${
								isActive
									? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
									: "text-zinc-400 hover:bg-white/5 hover:text-white"
							}`}
						>
							{item === "queue" ? (
								t("music.live.tabQueue", { count: state.queueTotal })
							) : item === "search" ? (
								<span className="flex items-center gap-2">
									<Search className="h-3.5 w-3.5" />
									<span>Búsqueda</span>
								</span>
							) : item === "lyrics" ? (
								t("music.live.tabLyrics")
							) : item === "likes" ? (
								t("music.live.tabLikes")
							) : item === "playlists" ? (
								t("music.live.tabPlaylists")
							) : item === "history" ? (
								t("music.live.tabHistory")
							) : (
								<span className="flex items-center gap-2">
									<Radio className="h-3.5 w-3.5" />
									<span>Nodos</span>
								</span>
							)}
						</Button>
					);
				})}
			</div>

			{/* Tab Panel Content */}
			{tab === "queue" ? (
				<Card>
					<div className="space-y-4">
						{state.queue.length > 0 ? (
							<ul className="divide-y divide-white/5 text-sm">
								{state.queue.map((track, index) => (
									<li
										key={`${track.title}-${String(index)}`}
										className="group flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-white/[0.02] px-2 rounded-card"
									>
										<div className="flex min-w-0 flex-1 items-center gap-3">
											<span className="font-mono text-xs text-zinc-500 w-5">#{index + 1}</span>
											{track.artworkUrl ? (
												<img
													src={track.artworkUrl}
													alt=""
													className="h-9 w-9 rounded-chip object-cover shadow"
												/>
											) : (
												<div className="flex h-9 w-9 items-center justify-center rounded-chip bg-zinc-800 text-zinc-500">
													<PlatformIcon source={track.sourceName} className="h-4 w-4" />
												</div>
											)}
											<div className="min-w-0 flex-1">
												<p className="truncate font-medium text-white group-hover:text-rose-200">
													{track.title}
												</p>
												<p className="truncate text-xs text-zinc-400">
													{track.author} · {formatMs(track.length)}
												</p>
											</div>
										</div>

										<div className="flex items-center gap-1">
											{index > 0 && (
												<button
													type="button"
													onClick={() => action.mutate({ action: "move", from: index + 1, to: index })}
													title="Subir"
													className="p-1.5 text-zinc-400 hover:text-white rounded-chip hover:bg-white/5"
												>
													<ArrowUp className="h-3.5 w-3.5" />
												</button>
											)}
											{index < state.queue.length - 1 && (
												<button
													type="button"
													onClick={() => action.mutate({ action: "move", from: index + 1, to: index + 2 })}
													title="Bajar"
													className="p-1.5 text-zinc-400 hover:text-white rounded-chip hover:bg-white/5"
												>
													<ArrowDown className="h-3.5 w-3.5" />
												</button>
											)}
											<Button
												variant="ghost"
												disabled={busy}
												onClick={() => action.mutate({ action: "jump", position: index + 1 })}
												className="text-xs h-8 px-2 text-zinc-300 hover:text-white"
											>
												Saltar
											</Button>
											<Button
												variant="ghost"
												disabled={busy}
												onClick={() => action.mutate({ action: "remove", position: index + 1 })}
												className="text-xs h-8 px-2 text-rose-400 hover:text-rose-300"
											>
												{t("music.live.remove")}
											</Button>
										</div>
									</li>
								))}
							</ul>
						) : (
							<div className="py-8 text-center space-y-2">
								<ListMusic className="mx-auto h-8 w-8 text-zinc-600" />
								<p className="text-muted-foreground text-sm">{t("music.live.emptyQueue")}</p>
								<button
									type="button"
									onClick={() => setTab("search")}
									className="text-xs font-semibold text-rose-400 hover:underline"
								>
									Explorar catálogo para añadir canciones →
								</button>
							</div>
						)}
					</div>
				</Card>
			) : null}

			{tab === "search" ? (
				<TrackSearchView
					guildId={guildId}
					voiceChannelId={state.voiceChannelId || voiceChannelId}
					onPlay={handlePlayTrack}
					onEnqueue={handleEnqueueTrack}
					likedTracks={likes.data?.likes ?? []}
				/>
			) : null}

			{tab === "lyrics" ? (
				<div className="border-border relative overflow-hidden rounded-card border p-4">
					{current?.artworkUrl ? (
						<div
							aria-hidden="true"
							className={`pointer-events-none absolute inset-0 bg-cover bg-center opacity-20 blur-2xl ${
								state.status === "playing" ? "motion-safe:animate-pulse" : ""
							}`}
							style={{ backgroundImage: `url(${current.artworkUrl})` }}
						/>
					) : null}
					<div className="relative max-h-96 space-y-2 overflow-y-auto text-sm">
						{!current ? (
							<p className="text-muted-foreground">{t("music.live.lyricsNeedTrack")}</p>
						) : lyrics.isPending ? (
							<p className="text-muted-foreground">{t("music.live.lyricsLoading")}</p>
						) : lyrics.data?.synced && lyrics.data.lines.length > 0 ? (
							<div className="space-y-2 text-center py-4">
								{lyrics.data.lines.map((line, index) => (
									<button
										key={`${String(line.ms)}-${String(index)}`}
										type="button"
										onClick={() => action.mutate({ action: "seek", position: line.ms })}
										className={`block w-full py-1.5 rounded-chip transition-all cursor-pointer ${
											index === activeLine
												? "text-rose-200 font-bold text-base scale-105 bg-rose-500/10"
												: "text-zinc-400 text-sm hover:text-white"
										}`}
									>
										{line.text || "♪ ♪ ♪"}
									</button>
								))}
							</div>
						) : lyrics.data?.plain ? (
							<pre className="whitespace-pre-wrap font-sans text-sm text-center py-4 text-zinc-300">
								{lyrics.data.plain}
							</pre>
						) : (
							<p className="text-muted-foreground text-center py-8">{t("music.live.lyricsEmpty")}</p>
						)}
					</div>
				</div>
			) : null}

			{tab === "likes" ? (
				<Card>
					{likes.data && likes.data.likes.length > 0 ? (
						<ul className="divide-border divide-y text-sm">
							{likes.data.likes.slice(0, 20).map((item, index) => (
								<li key={`${item.uri}-${String(index)}`} className="flex items-center justify-between gap-2 py-2">
									<div className="flex items-center gap-3 min-w-0 flex-1">
										{item.artworkUrl ? (
											<img src={item.artworkUrl} alt="" className="h-8 w-8 rounded-chip object-cover" />
										) : null}
										<span className="truncate text-white">
											{item.title} — {item.author}
										</span>
									</div>
									<Button
										variant="ghost"
										disabled={busy || (!item.uri && !item.title)}
										onClick={() =>
											action.mutate({
												action: "play",
												query: item.uri || item.title,
												...(state.voiceChannelId ? { voiceChannelId: state.voiceChannelId } : {}),
											})
										}
									>
										{t("music.live.play")}
									</Button>
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted-foreground text-sm text-center py-6">{t("music.live.likesEmpty")}</p>
					)}
				</Card>
			) : null}

			{tab === "playlists" ? (
				<Card className="space-y-4">
					{current ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								const name = playlistName.trim();
								if (!name) return;
								addPlaylistTrack.mutate(
									{
										name,
										track: {
											trackId: currentId,
											uri: current.uri ?? "",
											title: current.title,
											author: current.author,
											artworkUrl: current.artworkUrl,
											length: current.length,
											sourceName: current.sourceName,
										},
									},
									{ onSuccess: () => setPlaylistName("") },
								);
							}}
							className="flex flex-wrap gap-2"
						>
							<label className="sr-only" htmlFor="music-playlist-name">
								{t("music.live.playlistNameLabel")}
							</label>
							<input
								id="music-playlist-name"
								type="text"
								value={playlistName}
								onChange={(e) => setPlaylistName(e.target.value)}
								placeholder={t("music.live.playlistPlaceholder")}
								className="border-border bg-background min-w-[200px] flex-1 rounded-card border px-3 py-2 text-sm"
							/>
							<Button type="submit" disabled={addPlaylistTrack.isPending || playlistName.trim().length === 0}>
								{t("music.live.savePlaylist")}
							</Button>
						</form>
					) : null}

					{playlists.data && playlists.data.playlists.length > 0 ? (
						<ul className="divide-border divide-y text-sm">
							{playlists.data.playlists.map((pl) => (
								<li key={pl.name} className="flex items-center justify-between gap-2 py-2">
									<span className="truncate font-medium text-white">
										{t("music.live.playlistTracksCount", { name: pl.name, count: pl.tracks.length })}
									</span>
									<div className="flex gap-1">
										{pl.tracks[0] ? (
											<Button
												variant="ghost"
												disabled={busy}
												onClick={() =>
													action.mutate({
														action: "play",
														query: pl.tracks[0]!.url,
														...(state.voiceChannelId ? { voiceChannelId: state.voiceChannelId } : {}),
													})
												}
											>
												{t("music.live.playFirst")}
											</Button>
										) : null}
										<Button
											variant="ghost"
											disabled={deletePlaylist.isPending}
											onClick={() => deletePlaylist.mutate(pl.name)}
										>
											{t("music.live.delete")}
										</Button>
									</div>
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted-foreground text-sm text-center py-6">{t("music.live.playlistsEmpty")}</p>
					)}
				</Card>
			) : null}

			{tab === "history" ? (
				<Card>
					{history.data && history.data.history.length > 0 ? (
						<ul className="divide-border divide-y text-sm">
							{history.data.history.slice(0, 20).map((item, index) => (
								<li key={`${item.uri}-${String(index)}`} className="flex items-center justify-between gap-2 py-2">
									<div className="flex items-center gap-3 min-w-0 flex-1">
										{item.artworkUrl ? (
											<img src={item.artworkUrl} alt="" className="h-8 w-8 rounded-chip object-cover" />
										) : null}
										<span className="truncate text-white">
											{item.title} — {item.author} ({String(item.plays ?? 1)}×)
										</span>
									</div>
									<Button
										variant="ghost"
										disabled={busy || (!item.uri && !item.title)}
										onClick={() =>
											action.mutate({
												action: "play",
												query: item.uri || item.title,
												...(state.voiceChannelId ? { voiceChannelId: state.voiceChannelId } : {}),
											})
										}
									>
										{t("music.live.play")}
									</Button>
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted-foreground text-sm text-center py-6">{t("music.live.historyEmpty")}</p>
					)}
				</Card>
			) : null}

			{tab === "nodes" ? <AudioNodesView guildId={guildId} /> : null}

			<Refusal error={action.error} />

			{/* Sticky Player Dock on Bottom */}
			<PlayerDock
				state={state}
				onPlayPause={() => action.mutate({ action: state.paused ? "resume" : "pause" })}
				onSkip={() => action.mutate({ action: "skip" })}
				onPrevious={() => action.mutate({ action: "previous" })}
				onReplay={() => action.mutate({ action: "replay" })}
				onShuffle={() => action.mutate({ action: "shuffle" })}
				onLoop={() => action.mutate({ action: "loop", mode: nextLoopMode(state.loop) })}
				onVolume={(percent) => action.mutate({ action: "volume", percent })}
				onSeek={(position) => action.mutate({ action: "seek", position })}
				onFilter={(preset) => action.mutate({ action: "filter", preset })}
				onToggleLyrics={() => setTab("lyrics")}
				onToggleQueue={() => setTab("queue")}
				onToggleLike={() =>
					current &&
					toggleLike.mutate({
						trackId: currentId,
						uri: current.uri ?? "",
						title: current.title,
						author: current.author,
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
