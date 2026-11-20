import { Heart, ListPlus, Loader2, Play, Search, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/primitives";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import {
	type LibraryTrackItem,
	type SearchTrackItem,
	useMusicSearch,
	useToggleMusicLike,
} from "@/features/music/useMusic";
import { type TranslationKey } from "@/i18n";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

const SOURCES = [
	{ id: "auto", label: "studio.search.all" },
	{ id: "spotify", label: "studio.search.spotify" },
	{ id: "ytmusic", label: "studio.search.ytMusic" },
	{ id: "youtube", label: "studio.search.youtube" },
	{ id: "deezer", label: "studio.search.deezer" },
	{ id: "applemusic", label: "studio.search.appleMusic" },
	{ id: "soundcloud", label: "studio.search.soundcloud" },
] satisfies readonly { id: string; label: TranslationKey }[];

export function TrackSearchView({
	guildId,
	onPlay,
	onEnqueue,
	likedTracks = [],
}: {
	guildId: string;
	voiceChannelId?: string;
	onPlay: (query: string, source?: string) => void;
	onEnqueue: (query: string, source?: string) => void;
	likedTracks?: LibraryTrackItem[];
}): React.JSX.Element {
	const { t } = useTranslation();
	const [inputQuery, setInputQuery] = useState("");
	const [activeQuery, setActiveQuery] = useState("");
	const [source, setSource] = useState<string>("auto");

	const searchQuery = useMusicSearch(guildId, activeQuery, source === "auto" ? undefined : source);
	const toggleLike = useToggleMusicLike(guildId);

	const handleSearch = (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = inputQuery.trim();
		if (!trimmed) return;
		setActiveQuery(trimmed);
	};

	const isLiked = (track: SearchTrackItem): boolean => {
		const trackUri = track.uri ?? track.title;
		return likedTracks.some((item) => item.uri === trackUri || item.title === track.title);
	};

	const handleToggleLike = (track: SearchTrackItem) => {
		const trackId = track.uri ?? track.title;
		toggleLike.mutate({
			trackId,
			uri: track.uri ?? "",
			title: track.title,
			author: track.author,
			artworkUrl: track.artworkUrl,
			length: track.length,
			sourceName: track.sourceName,
		});
	};

	const tracks = searchQuery.data?.tracks ?? [];

	return (
		<div className="space-y-4">
			{/* Search Header Form */}
			<form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
				<div className="relative flex-1">
					<Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
					<input
						type="search"
						value={inputQuery}
						onChange={(e) => setInputQuery(e.target.value)}
						placeholder={t("studio.search.placeholder")}
						className="h-11 w-full rounded-field border border-white/10 bg-zinc-900/80 pl-10 pr-9 text-sm text-white placeholder-zinc-500 shadow-inner focus:border-rose-500/50 focus:outline-none focus:ring-1 focus:ring-rose-500/50"
					/>
					{inputQuery && (
						<button
							type="button"
							onClick={() => {
								setInputQuery("");
								setActiveQuery("");
							}}
							className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
						>
							<X className="h-4 w-4" />
						</button>
					)}
				</div>

				<button
					type="submit"
					disabled={!inputQuery.trim() || searchQuery.isFetching}
					className="flex h-11 items-center justify-center gap-2 rounded-field bg-gradient-to-r from-rose-600 to-rose-700 px-6 text-sm font-semibold text-white shadow-md transition-all hover:from-rose-500 hover:to-rose-600 disabled:opacity-50"
				>
					{searchQuery.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
					<span>{t("studio.search.action")}</span>
				</button>
			</form>

			{/* Source Tabs */}
			<div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1 text-xs">
				{SOURCES.map((s) => {
					const isActive = source === s.id;
					return (
						<button
							key={s.id}
							type="button"
							onClick={() => {
								setSource(s.id);
								if (activeQuery) {
									// Trigger search again with new source
									setActiveQuery(activeQuery);
								}
							}}
							className={`flex items-center gap-2 rounded-chip border px-3 py-1.5 font-medium transition-all ${
								isActive
									? "border-rose-500/40 bg-rose-500/15 text-rose-300 shadow-sm"
									: "border-white/5 bg-white/[0.03] text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
							}`}
						>
							{s.id !== "auto" && <PlatformIcon source={s.id} className="h-3.5 w-3.5" />}
							<span>{t(s.label)}</span>
						</button>
					);
				})}
			</div>

			{/* Results Container */}
			{searchQuery.isFetching ? (
				<Card className="flex flex-col items-center justify-center py-16 text-center">
					<Loader2 className="mb-3 h-8 w-8 text-rose-500 animate-spin" />
					<p className="text-sm font-medium text-zinc-300">{t("studio.search.searching", { source })}</p>
				</Card>
			) : activeQuery && tracks.length === 0 ? (
				<Card className="flex flex-col items-center justify-center py-16 text-center">
					<Search className="mb-3 h-8 w-8 text-zinc-600" />
					<h4 className="text-base font-semibold text-white">{t("studio.search.noResults")}</h4>
					<p className="mt-1 text-xs text-zinc-500">{t("studio.search.noResultsBody")}</p>
				</Card>
			) : tracks.length > 0 ? (
				<div className="space-y-2">
					<div className="flex items-center justify-between text-xs text-zinc-400 px-1">
						<span>{t("studio.search.results", { count: tracks.length })}</span>
						<span>{t("studio.search.resultsHint")}</span>
					</div>

					<div className="grid gap-2">
						{tracks.map((track, idx) => {
							const liked = isLiked(track);
							const trackQuery = track.uri ?? `${track.title} ${track.author}`;

							return (
								<div
									key={idx}
									className="group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-2.5 transition-all hover:border-white/15 hover:bg-zinc-800/80"
								>
									{/* Track Artwork + Info */}
									<div className="flex min-w-0 flex-1 items-center gap-3">
										{track.artworkUrl ? (
											<img
												src={track.artworkUrl}
												alt={track.title}
												className="h-12 w-12 shrink-0 rounded-tile object-cover shadow"
												loading="lazy"
											/>
										) : (
											<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-tile bg-zinc-800 text-zinc-500">
												<PlatformIcon source={track.sourceName} className="h-6 w-6" />
											</div>
										)}

										<div className="min-w-0 flex-1">
											<h4 className="truncate text-sm font-semibold text-white group-hover:text-rose-200">
												{track.title}
											</h4>
											<div className="flex items-center gap-2 text-xs text-zinc-400">
												<span className="truncate">{track.author}</span>
												<span>·</span>
												<span className="font-mono text-[11px] text-zinc-500">{formatMs(track.length)}</span>
												<span className="inline-flex items-center gap-1 rounded-chip bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
													<PlatformIcon source={track.sourceName} className="h-3 w-3" />
													<span className="capitalize">{track.sourceName}</span>
												</span>
											</div>
										</div>
									</div>

									{/* Action Buttons */}
									<div className="flex items-center gap-2 shrink-0">
										<button
											type="button"
											onClick={() => handleToggleLike(track)}
											title={liked ? t("studio.dock.unfavorite") : t("studio.dock.favorite")}
											className={`flex h-9 w-9 items-center justify-center rounded-chip border transition-colors ${
												liked
													? "border-rose-500/40 bg-rose-500/10 text-rose-500"
													: "border-white/5 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
											}`}
										>
											<Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
										</button>

										<button
											type="button"
											onClick={() => onEnqueue(trackQuery, source === "auto" ? undefined : source)}
											title={t("studio.search.enqueue")}
											className="flex h-9 items-center gap-2 rounded-chip border border-white/10 bg-white/5 px-3 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
										>
											<ListPlus className="h-3.5 w-3.5" />
											<span className="hidden sm:inline">{t("studio.search.queue")}</span>
										</button>

										<button
											type="button"
											onClick={() => onPlay(trackQuery, source === "auto" ? undefined : source)}
											title={t("studio.search.playNow")}
											className="flex h-9 items-center gap-2 rounded-chip bg-rose-600 px-3 text-xs font-semibold text-white shadow-sm hover:bg-rose-500"
										>
											<Play className="h-3.5 w-3.5 fill-current" />
											<span>{t("studio.search.play")}</span>
										</button>
									</div>
								</div>
							);
						})}
					</div>
				</div>
			) : (
				<Card className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
					<Search className="mb-2 h-7 w-7 text-zinc-600" />
					<p className="text-sm font-medium text-zinc-400">{t("studio.search.idle")}</p>
					<p className="mt-1 text-xs text-zinc-600">{t("studio.search.idleBody")}</p>
				</Card>
			)}
		</div>
	);
}
