import { Disc3, Heart, ListMusic, Mic2, Music2, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { WaveformBars } from "@/features/music/components/WaveformBars";
import { type LyricsResponse } from "@/features/music/useMusic";
import { type MusicPlayerSnapshot } from "@testify/shared";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

export function NowPlayingSidePanel({
	state,
	lyrics,
	isLiked,
	onToggleLike,
	onOpenLyrics,
	onOpenQueue,
}: {
	state: MusicPlayerSnapshot | null | undefined;
	lyrics: LyricsResponse | null | undefined;
	isLiked: boolean;
	onToggleLike?: () => void;
	onOpenLyrics: () => void;
	onOpenQueue: () => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const track = state?.current;
	const isPlaying = state?.status === "playing" && !state?.paused;
	const nextTrack = state?.queue?.[0];

	if (!state || !state.active || !track) {
		return (
			<aside
				aria-label={t("studio.side.trackDetails")}
				className="hidden xl:flex w-80 shrink-0 flex-col items-center justify-center border-l border-white/[0.06] bg-[#0b0b0f] p-6 text-center"
			>
				<div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.04] text-zinc-600">
					<Music2 className="h-7 w-7" />
				</div>
				<p className="mt-3 text-sm font-semibold text-white">{t("studio.side.silent")}</p>
				<p className="mt-1 text-xs text-zinc-500">{t("studio.side.silentBody")}</p>
			</aside>
		);
	}

	const syncedLines = lyrics?.lines ?? [];
	const previewLine = syncedLines.find((l) => l.ms >= (track.elapsed ?? 0))?.text || syncedLines[0]?.text;

	return (
		<aside
			aria-label={t("studio.side.trackDetails")}
			className="hidden xl:flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-white/[0.06] bg-[#0b0b0f] p-4"
		>
			<div className="flex items-center justify-between pb-1">
				<div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
					<Sparkles className="h-3.5 w-3.5 text-rose-400" />
					<span>{t("studio.live.nowPlaying")}</span>
				</div>
				{isPlaying && <WaveformBars playing={true} />}
			</div>

			{/* Artwork + Title */}
			<div className="group relative overflow-hidden rounded-tile bg-zinc-900 shadow-2xl">
				{track.artworkUrl ? (
					<img
						src={track.artworkUrl}
						alt={track.title}
						className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
					/>
				) : (
					<div className="flex aspect-square w-full items-center justify-center bg-gradient-to-br from-rose-950/60 to-zinc-900 text-zinc-600">
						<Disc3 className={`h-16 w-16 ${isPlaying ? "animate-spin" : ""}`} />
					</div>
				)}
			</div>

			{/* Title & Like */}
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0 flex-1">
					<p className="truncate text-base font-bold text-white">♪ {track.title}</p>
					<p className="truncate text-xs text-zinc-400">{track.author}</p>
				</div>
				{onToggleLike && (
					<button
						type="button"
						onClick={onToggleLike}
						title={isLiked ? t("studio.dock.unfavorite") : t("studio.dock.favorite")}
						className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
							isLiked ? "text-rose-500" : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
						}`}
					>
						<Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
					</button>
				)}
			</div>

			{/* Metadata Pills */}
			<div className="space-y-2 rounded-tile bg-white/[0.03] p-3 text-xs">
				<div className="flex items-center justify-between text-zinc-400">
					<span>{t("studio.side.source")}</span>
					<span className="inline-flex items-center gap-1 font-medium capitalize text-white">
						<PlatformIcon source={track.sourceName} className="h-3.5 w-3.5" />
						{track.sourceName}
					</span>
				</div>
				<div className="flex items-center justify-between text-zinc-400">
					<span>{t("studio.side.duration")}</span>
					<span className="font-mono text-white">{formatMs(track.length)}</span>
				</div>
				{track.requester && (
					<div className="flex items-center justify-between text-zinc-400">
						<span>{t("studio.side.addedBy")}</span>
						<span className="font-semibold text-rose-300">@{track.requester}</span>
					</div>
				)}
			</div>

			{/* Mini Lyrics Preview */}
			<div className="rounded-tile bg-white/[0.03] p-3">
				<div className="flex items-center justify-between text-xs font-medium text-zinc-300">
					<div className="flex items-center gap-2">
						<Mic2 className="h-3.5 w-3.5 text-rose-400" />
						<span>{t("studio.side.lyrics")}</span>
					</div>
					<button
						type="button"
						onClick={onOpenLyrics}
						className="text-[11px] font-semibold text-rose-400 hover:text-rose-300"
					>
						{t("studio.side.expand")}
					</button>
				</div>
				<p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-400">
					{previewLine ? `“${previewLine}”` : t("studio.side.lyricsHint")}
				</p>
			</div>

			{/* Next Up Card */}
			{nextTrack && (
				<div className="rounded-tile bg-white/[0.03] p-3">
					<div className="flex items-center justify-between text-xs font-medium text-zinc-300">
						<div className="flex items-center gap-2">
							<ListMusic className="h-3.5 w-3.5 text-zinc-400" />
							<span>{t("studio.queue.upNext")}</span>
						</div>
						<button
							type="button"
							onClick={onOpenQueue}
							className="text-[11px] font-semibold text-zinc-400 hover:text-white"
						>
							{t("studio.side.viewQueue", { count: state.queue.length })}
						</button>
					</div>

					<div className="mt-2 flex items-center gap-2">
						{nextTrack.artworkUrl ? (
							<img
								src={nextTrack.artworkUrl}
								alt={nextTrack.title}
								className="h-10 w-10 shrink-0 rounded-chip object-cover shadow"
							/>
						) : (
							<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-chip bg-zinc-800 text-zinc-500">
								<PlatformIcon source={nextTrack.sourceName} className="h-4 w-4" />
							</div>
						)}
						<div className="min-w-0 flex-1">
							<p className="truncate text-xs font-medium text-white">{nextTrack.title}</p>
							<p className="truncate text-[11px] text-zinc-500">{nextTrack.author}</p>
						</div>
					</div>
				</div>
			)}
		</aside>
	);
}
