import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Heart, ListMusic, Play, Plus, Sparkles, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/primitives";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { useDeletePlaylist, useMusicHistory, useMusicLikes, useMusicPlaylists } from "@/features/music/useMusic";
import { useMusicStudioStore } from "@/features/music/useMusicStudioStore";

export function DiscoveryView({
	guildId,
	onPlay,
	onEnqueue,
}: {
	guildId: string;
	onPlay: (query: string) => void;
	onEnqueue?: (query: string) => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const historyQuery = useMusicHistory(guildId);
	const likesQuery = useMusicLikes(guildId);
	const playlistsQuery = useMusicPlaylists(guildId);
	const deletePlaylist = useDeletePlaylist(guildId);

	const section = useMusicStudioStore((state) => state.discoverySection);
	const setSection = useMusicStudioStore((state) => state.setDiscoverySection);
	const [emblaRef, emblaApi] = useEmblaCarousel({ align: "start", dragFree: true });

	const history = historyQuery.data?.history ?? [];
	const likes = likesQuery.data?.likes ?? [];
	const playlists = playlistsQuery.data?.playlists ?? [];
	const quickPicks = (history.length > 0 ? history : likes).slice(0, 6);

	return (
		<div className="space-y-6">
			{/* Navigation Filter Pills */}
			<div className="flex items-center gap-2 border-b border-white/10 pb-3 text-xs">
				<button
					type="button"
					onClick={() => setSection("all")}
					className={`rounded-chip px-3 py-1.5 font-medium transition-colors ${
						section === "all" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
					}`}
				>
					{t("studio.discovery.all")}
				</button>
				<button
					type="button"
					onClick={() => setSection("history")}
					className={`rounded-chip px-3 py-1.5 font-medium transition-colors ${
						section === "history" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
					}`}
				>
					{t("studio.discovery.historyTab", { count: history.length })}
				</button>
				<button
					type="button"
					onClick={() => setSection("likes")}
					className={`rounded-chip px-3 py-1.5 font-medium transition-colors ${
						section === "likes" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
					}`}
				>
					{t("studio.discovery.likesTab", { count: likes.length })}
				</button>
				<button
					type="button"
					onClick={() => setSection("playlists")}
					className={`rounded-chip px-3 py-1.5 font-medium transition-colors ${
						section === "playlists" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white"
					}`}
				>
					{t("studio.discovery.playlistsTab", { count: playlists.length })}
				</button>
			</div>

			{/* Quick Picks Strip (Spotify / Beatra style) */}
			{section === "all" && quickPicks.length > 0 && (
				<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{quickPicks.map((item, idx) => (
						<button
							key={`qp-${idx}`}
							type="button"
							onClick={() => onPlay(item.uri || `${item.title} ${item.author}`)}
							className="group flex items-center gap-3 overflow-hidden rounded-field bg-white/[0.05] pr-3 text-left transition hover:bg-white/[0.11]"
						>
							{item.artworkUrl ? (
								<img src={item.artworkUrl} alt={item.title} className="h-12 w-12 shrink-0 object-cover" />
							) : (
								<div className="flex h-12 w-12 shrink-0 items-center justify-center bg-zinc-800 text-zinc-400">
									<PlatformIcon source={item.sourceName} className="h-5 w-5" />
								</div>
							)}
							<div className="min-w-0 flex-1">
								<p className="truncate text-xs font-bold text-white">{item.title}</p>
								<p className="truncate text-[11px] text-zinc-400">{item.author}</p>
							</div>
							<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-lg transition group-hover:scale-105 group-hover:opacity-100">
								<Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
							</span>
						</button>
					))}
				</div>
			)}

			{/* Server History Section (Apple Music / Spotify Square Cards) */}
			{(section === "all" || section === "history") && (
				<div className="space-y-3">
					<div className="flex items-center justify-between px-1">
						<div>
							<p className="flex items-center gap-2 text-base font-bold text-white">
								<Sparkles className="h-4 w-4 text-rose-400" />
								<span>{t("studio.discovery.recentTitle")}</span>
							</p>
							<p className="text-xs text-zinc-400">{t("studio.discovery.recentBody")}</p>
						</div>
						{history.length > 0 && (
							<div className="flex items-center gap-1">
								<button
									type="button"
									aria-label={t("studio.discovery.previous")}
									onClick={() => emblaApi?.scrollPrev()}
									className="rounded-full border border-white/10 bg-zinc-900/80 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
								>
									<ChevronLeft className="h-4 w-4" />
								</button>
								<button
									type="button"
									aria-label={t("studio.discovery.next")}
									onClick={() => emblaApi?.scrollNext()}
									className="rounded-full border border-white/10 bg-zinc-900/80 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
								>
									<ChevronRight className="h-4 w-4" />
								</button>
							</div>
						)}
					</div>

					{history.length === 0 ? (
						<Card className="py-8 text-center text-xs text-zinc-500">{t("music.live.historyEmpty")}</Card>
					) : (
						<div ref={emblaRef} className="overflow-hidden">
							<div className="flex gap-3">
								{history.slice(0, 12).map((item, idx) => (
									<div
										key={idx}
										className="group flex min-w-[160px] flex-[0_0_46%] flex-col rounded-card bg-white/[0.03] p-3 transition hover:bg-white/[0.08] sm:flex-[0_0_28%] lg:flex-[0_0_20%]"
									>
										<div className="relative aspect-square w-full overflow-hidden rounded-field bg-zinc-800 shadow-lg">
											{item.artworkUrl ? (
												<img
													src={item.artworkUrl}
													alt={item.title}
													className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
												/>
											) : (
												<div className="flex h-full w-full items-center justify-center text-zinc-500">
													<PlatformIcon source={item.sourceName} className="h-8 w-8" />
												</div>
											)}
											<button
												type="button"
												onClick={() => onPlay(item.uri || `${item.title} ${item.author}`)}
												title={t("studio.search.play")}
												className="absolute bottom-2 right-2 flex h-10 w-10 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-xl transition-all hover:scale-105 hover:bg-rose-400 group-hover:translate-y-0 group-hover:opacity-100"
											>
												<Play className="ml-0.5 h-4 w-4 fill-current" />
											</button>
										</div>
										<p className="mt-2.5 truncate text-xs font-bold text-white">{item.title}</p>
										<p className="mt-0.5 truncate text-[11px] text-zinc-400">{item.author}</p>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{/* User Liked Tracks Section — Spotify Tracklist Table (only in dedicated Likes tab) */}
			{section === "likes" && (
				<div className="space-y-4">
					<div className="flex flex-wrap items-end gap-4 rounded-tile bg-gradient-to-br from-rose-600/35 via-fuchsia-900/25 to-zinc-900/40 p-6 ring-1 ring-white/10">
						<div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-card bg-gradient-to-br from-rose-500 to-fuchsia-600 shadow-2xl">
							<Heart className="h-10 w-10 fill-white text-white" />
						</div>
						<div className="min-w-0 flex-1">
							<p className="text-[11px] font-bold uppercase tracking-widest text-rose-200/90">
								{t("studio.discovery.library")}
							</p>
							<h3 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
								{t("studio.discovery.likedTitle")}
							</h3>
							<p className="mt-1 text-xs text-zinc-300">
								{t("studio.discovery.likedBody")} · <span className="font-semibold text-white">{likes.length}</span>
							</p>
						</div>
						{likes.length > 0 && (
							<button
								type="button"
								onClick={() => {
									const first = likes[0];
									if (first) onPlay(first.uri || `${first.title} ${first.author}`);
								}}
								title={t("studio.search.play")}
								className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-xl transition hover:scale-105 hover:bg-rose-400"
							>
								<Play className="ml-0.5 h-5 w-5 fill-current" />
							</button>
						)}
					</div>

					{likes.length === 0 ? (
						<Card className="py-10 text-center text-xs text-zinc-500">{t("music.live.likesEmpty")}</Card>
					) : (
						<div className="overflow-hidden rounded-card border border-white/[0.06] bg-white/[0.02]">
							<div className="grid grid-cols-[36px_1fr_auto] items-center gap-3 border-b border-white/[0.06] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
								<span className="text-center">#</span>
								<span>{t("studio.discovery.titleColumn")}</span>
								<span className="pr-2">{t("studio.discovery.actions")}</span>
							</div>
							<div className="divide-y divide-white/[0.04]">
								{likes.map((item, idx) => (
									<div
										key={idx}
										className="group grid grid-cols-[36px_1fr_auto] items-center gap-3 px-4 py-2 transition hover:bg-white/[0.06]"
									>
										<button
											type="button"
											onClick={() => onPlay(item.uri || `${item.title} ${item.author}`)}
											aria-label={t("studio.search.play")}
											className="flex h-7 w-7 items-center justify-center justify-self-center text-xs font-medium text-zinc-400"
										>
											<span className="group-hover:hidden">{idx + 1}</span>
											<Play className="hidden h-3.5 w-3.5 fill-white text-white group-hover:block" />
										</button>

										<div className="flex min-w-0 items-center gap-3">
											{item.artworkUrl ? (
												<img
													src={item.artworkUrl}
													alt={item.title}
													className="h-10 w-10 shrink-0 rounded-chip object-cover"
												/>
											) : (
												<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-chip bg-zinc-800 text-zinc-500">
													<PlatformIcon source={item.sourceName} className="h-5 w-5" />
												</div>
											)}
											<div className="min-w-0">
												<p className="truncate text-sm font-semibold text-white group-hover:text-rose-200">
													{item.title}
												</p>
												<p className="truncate text-xs text-zinc-400">{item.author}</p>
											</div>
										</div>

										<div className="flex items-center gap-2">
											<Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
											{onEnqueue && (
												<button
													type="button"
													onClick={() => onEnqueue(item.uri || `${item.title} ${item.author}`)}
													title={t("studio.discovery.addToQueue")}
													className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
												>
													<Plus className="h-4 w-4" />
												</button>
											)}
										</div>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{/* User Playlists Section */}
			{(section === "all" || section === "playlists") && (
				<div className="space-y-3">
					<div className="flex items-center justify-between px-1">
						<div>
							<p className="text-sm font-bold text-white flex items-center gap-2">
								<ListMusic className="h-4 w-4 text-purple-400" />
								<span>{t("studio.discovery.playlistsTitle")}</span>
							</p>
							<p className="text-xs text-zinc-400">{t("studio.discovery.playlistsBody")}</p>
						</div>
					</div>

					{playlists.length === 0 ? (
						<Card className="py-8 text-center text-xs text-zinc-500">{t("music.live.playlistsEmpty")}</Card>
					) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
							{playlists.map((pl) => (
								<Card key={pl.name} className="flex flex-col justify-between gap-3">
									<div>
										<h5 className="font-semibold text-white text-sm">{pl.name}</h5>
										<p className="text-xs text-zinc-400 mt-0.5">
											{t("studio.discovery.tracks", { count: pl.tracks.length })}
										</p>
									</div>

									<div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
										<button
											type="button"
											onClick={() => {
												const first = pl.tracks[0];
												if (first?.url) onPlay(first.url);
											}}
											disabled={pl.tracks.length === 0}
											className="flex items-center gap-2 rounded-chip bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-50"
										>
											<Play className="h-3 w-3 fill-current" />
											<span>{t("music.live.playFirst")}</span>
										</button>

										<button
											type="button"
											onClick={() => deletePlaylist.mutate(pl.name)}
											title={t("music.live.delete")}
											className="text-zinc-500 hover:text-rose-400 p-1"
										>
											<Trash2 className="h-4 w-4" />
										</button>
									</div>
								</Card>
							))}
						</div>
					)}
				</div>
			)}
		</div>
	);
}
