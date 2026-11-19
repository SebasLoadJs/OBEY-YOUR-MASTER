import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Heart, ListMusic, Play, Sparkles, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/primitives";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { useDeletePlaylist, useMusicHistory, useMusicLikes, useMusicPlaylists } from "@/features/music/useMusic";
import { useMusicStudioStore } from "@/features/music/useMusicStudioStore";

export function DiscoveryView({
	guildId,
	onPlay,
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

			{/* Server History Section */}
			{(section === "all" || section === "history") && (
				<div className="space-y-3">
					<div className="flex items-center justify-between px-1">
						<div>
							<p className="text-sm font-bold text-white flex items-center gap-2">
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
									className="rounded-chip border border-white/10 bg-zinc-900/80 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
								>
									<ChevronLeft className="h-4 w-4" />
								</button>
								<button
									type="button"
									aria-label={t("studio.discovery.next")}
									onClick={() => emblaApi?.scrollNext()}
									className="rounded-chip border border-white/10 bg-zinc-900/80 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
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
										className="group flex min-w-[240px] flex-[0_0_82%] items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/50 p-2.5 transition-all hover:border-white/15 hover:bg-zinc-800/80 sm:flex-[0_0_46%] lg:flex-[0_0_32%]"
									>
										<div className="flex min-w-0 flex-1 items-center gap-2">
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
											<div className="min-w-0 flex-1">
												<p className="truncate text-xs font-semibold text-white group-hover:text-rose-200">
													{item.title}
												</p>
												<p className="truncate text-[11px] text-zinc-400">{item.author}</p>
											</div>
										</div>

										<div className="flex items-center gap-1 shrink-0">
											<button
												type="button"
												onClick={() => onPlay(item.uri || `${item.title} ${item.author}`)}
												title={t("studio.search.play")}
												className="flex h-8 w-8 items-center justify-center rounded-chip bg-rose-600/80 text-white hover:bg-rose-500"
											>
												<Play className="h-3.5 w-3.5 fill-current" />
											</button>
										</div>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{/* User Liked Tracks Section */}
			{(section === "all" || section === "likes") && (
				<div className="space-y-3">
					<div className="flex items-center justify-between px-1">
						<div>
							<p className="text-sm font-bold text-white flex items-center gap-2">
								<Heart className="h-4 w-4 text-rose-500 fill-current" />
								<span>{t("studio.discovery.likedTitle")}</span>
							</p>
							<p className="text-xs text-zinc-400">{t("studio.discovery.likedBody")}</p>
						</div>
					</div>

					{likes.length === 0 ? (
						<Card className="py-8 text-center text-xs text-zinc-500">{t("music.live.likesEmpty")}</Card>
					) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
							{likes.slice(0, 12).map((item, idx) => (
								<div
									key={idx}
									className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/50 p-2.5 hover:border-white/15 hover:bg-zinc-800/80 transition-all"
								>
									<div className="flex min-w-0 flex-1 items-center gap-2">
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
										<div className="min-w-0 flex-1">
											<p className="truncate text-xs font-semibold text-white group-hover:text-rose-200">
												{item.title}
											</p>
											<p className="truncate text-[11px] text-zinc-400">{item.author}</p>
										</div>
									</div>

									<div className="flex items-center gap-1 shrink-0">
										<button
											type="button"
											onClick={() => onPlay(item.uri || `${item.title} ${item.author}`)}
											title={t("studio.search.play")}
											className="flex h-8 w-8 items-center justify-center rounded-chip bg-rose-600/80 text-white hover:bg-rose-500"
										>
											<Play className="h-3.5 w-3.5 fill-current" />
										</button>
									</div>
								</div>
							))}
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
