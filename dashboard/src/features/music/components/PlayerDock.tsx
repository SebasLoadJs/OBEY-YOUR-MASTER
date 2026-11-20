import { type MusicPlayerSnapshot } from "@testify/shared";
import {
	Heart,
	ListMusic,
	Mic2,
	Pause,
	Play,
	Repeat,
	Repeat1,
	RotateCcw,
	Shuffle,
	SkipBack,
	SkipForward,
	SlidersHorizontal,
	Volume1,
	Volume2,
	VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";
import { type TranslationKey } from "@/i18n";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

const FILTER_PRESETS = [
	{ id: "clear", label: "studio.filter.clear" },
	{ id: "bassboost-low", label: "studio.filter.bassLow" },
	{ id: "bassboost-medium", label: "studio.filter.bassMedium" },
	{ id: "bassboost-high", label: "studio.filter.bassHigh" },
	{ id: "nightcore", label: "studio.filter.nightcore" },
	{ id: "vaporwave", label: "studio.filter.vaporwave" },
	{ id: "8d", label: "studio.filter.eightD" },
	{ id: "karaoke", label: "studio.filter.karaoke" },
	{ id: "soft", label: "studio.filter.soft" },
	{ id: "pop", label: "studio.filter.pop" },
	{ id: "treblebass", label: "studio.filter.trebleBass" },
] satisfies readonly { id: string; label: TranslationKey }[];

export function PlayerDock({
	state,
	onPlayPause,
	onSkip,
	onPrevious,
	onReplay,
	onShuffle,
	onLoop,
	onVolume,
	onSeek,
	onFilter,
	onToggleLyrics,
	onToggleQueue,
	onToggleLike,
	isLiked = false,
	activeTab,
}: {
	state: MusicPlayerSnapshot | null | undefined;
	onPlayPause: () => void;
	onSkip: () => void;
	onPrevious: () => void;
	onReplay: () => void;
	onShuffle: () => void;
	onLoop: () => void;
	onVolume: (percent: number) => void;
	onSeek: (positionMs: number) => void;
	onFilter: (preset: string) => void;
	onToggleLyrics: () => void;
	onToggleQueue: () => void;
	onToggleLike?: () => void;
	isLiked?: boolean;
	activeTab?: string;
}): React.JSX.Element | null {
	const { t } = useTranslation();
	const track = state?.current;
	const isPlaying = state?.status === "playing" && !state.paused;
	const currentVolume = state?.volume ?? 100;

	const [volumeDraft, setVolumeDraft] = useState(currentVolume);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [seekingPos, setSeekingPos] = useState<number | null>(null);

	useEffect(() => {
		setVolumeDraft(currentVolume);
	}, [currentVolume]);

	if (!state?.active) {
		return null;
	}

	const totalMs = track?.length ?? 0;
	const elapsedMs = seekingPos ?? track?.elapsed ?? 0;
	const progressPct = totalMs > 0 ? Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100)) : 0;

	const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
		if (totalMs <= 0) return;
		const rect = e.currentTarget.getBoundingClientRect();
		const clickX = e.clientX - rect.left;
		const ratio = Math.max(0, Math.min(1, clickX / rect.width));
		const targetMs = Math.round(ratio * totalMs);
		setSeekingPos(targetMs);
		onSeek(targetMs);
		setTimeout(() => setSeekingPos(null), 300);
	};

	const VolumeIcon = volumeDraft === 0 ? VolumeX : volumeDraft < 50 ? Volume1 : Volume2;

	return (
		<footer className="sticky bottom-0 z-40 flex h-20 w-full shrink-0 items-center justify-between border-t border-white/10 bg-[#0c0c10]/95 px-4 backdrop-blur-xl shadow-2xl transition-all">
			{/* Left: Track Information */}
			<div className="flex min-w-0 flex-1 items-center gap-3 sm:max-w-[280px]">
				{track?.artworkUrl ? (
					<img
						src={track.artworkUrl}
						alt={track.title}
						className="h-12 w-12 shrink-0 rounded-card object-cover shadow-md"
						style={{ boxShadow: "0 0 24px -8px var(--studio-accent)" }}
					/>
				) : (
					<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-zinc-800 text-zinc-500 shadow-md">
						<PlatformIcon source={track?.sourceName ?? "unknown"} className="h-6 w-6" />
					</div>
				)}

				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-semibold text-white">
						{track ? `♪ ${track.title}` : t("studio.dock.nothingPlaying")}
					</p>
					<p className="truncate text-xs text-zinc-400">{track?.author ?? t("studio.dock.pickTrack")}</p>
				</div>

				{track && onToggleLike && (
					<button
						type="button"
						onClick={onToggleLike}
						title={isLiked ? t("studio.dock.unfavorite") : t("studio.dock.favorite")}
						className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-chip transition-colors ${
							isLiked ? "text-rose-500" : "text-zinc-500 hover:text-white"
						}`}
					>
						<Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
					</button>
				)}
			</div>

			{/* Center: Controls + Progress Scrubber */}
			<div className="flex flex-1 max-w-xl flex-col items-center gap-2 px-4">
				{/* Transport Buttons */}
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={onShuffle}
						title={t("studio.dock.shuffleQueue")}
						className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
					>
						<Shuffle className="h-3.5 w-3.5" />
					</button>

					<button
						type="button"
						onClick={onPrevious}
						title={t("studio.dock.previousTrack")}
						className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-300 hover:bg-white/10 hover:text-white"
					>
						<SkipBack className="h-4 w-4" />
					</button>

					<button
						type="button"
						onClick={onPlayPause}
						title={isPlaying ? t("studio.dock.pausePlayback") : t("studio.dock.resumePlayback")}
						className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--studio-accent)] text-white shadow-lg transition-transform hover:scale-105 hover:opacity-90 active:scale-95"
					>
						{isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
					</button>

					<button
						type="button"
						onClick={onSkip}
						title={t("studio.dock.skipTrack")}
						className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-300 hover:bg-white/10 hover:text-white"
					>
						<SkipForward className="h-4 w-4" />
					</button>

					<button
						type="button"
						onClick={onLoop}
						title={t("studio.dock.loop", { mode: state.loop })}
						className={`flex h-8 w-8 items-center justify-center rounded-chip transition-colors ${
							state.loop !== "none"
								? "text-rose-400 bg-rose-500/10"
								: "text-zinc-400 hover:bg-white/10 hover:text-white"
						}`}
					>
						{state.loop === "track" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
					</button>

					<button
						type="button"
						onClick={onReplay}
						title={t("studio.dock.replayTrack")}
						className="hidden sm:flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
					>
						<RotateCcw className="h-3.5 w-3.5" />
					</button>
				</div>

				{/* Progress Scrubber Bar */}
				<div className="flex w-full items-center gap-2 text-[11px] font-mono text-zinc-400">
					<span>{formatMs(elapsedMs)}</span>
					<div onClick={handleScrub} className="group relative flex h-4 flex-1 items-center cursor-pointer">
						<div className="h-1.5 w-full rounded-full bg-zinc-800 transition-all group-hover:h-2">
							<div
								style={{ width: `${progressPct}%` }}
								className="h-full rounded-full bg-[var(--studio-accent)] relative transition-all"
							>
								<span className="absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-white opacity-0 shadow-md group-hover:opacity-100 transition-opacity" />
							</div>
						</div>
					</div>
					<span>{formatMs(totalMs)}</span>
				</div>
			</div>

			{/* Right: Audio Filters, Lyrics, Volume, Queue */}
			<div className="flex items-center gap-2">
				{/* Audio Filters Dropdown */}
				<div className="relative">
					<button
						type="button"
						onClick={() => setFiltersOpen((prev) => !prev)}
						title={t("studio.dock.filtersTitle")}
						className={`flex h-8 w-8 items-center justify-center rounded-chip border transition-colors ${
							filtersOpen
								? "border-rose-500/40 bg-rose-500/15 text-rose-300"
								: "border-white/5 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
						}`}
					>
						<SlidersHorizontal className="h-3.5 w-3.5" />
					</button>

					{filtersOpen && (
						<div className="absolute right-0 bottom-12 z-50 w-52 rounded-card border border-white/10 bg-zinc-900 p-2 shadow-2xl backdrop-blur-xl space-y-1 text-xs">
							<div className="px-2 py-1 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
								{t("studio.dock.audioEffects")}
							</div>
							{FILTER_PRESETS.map((p) => {
								const filters = state.filters ?? [];
								const active = filters.length === 0 ? p.id === "clear" : filters.includes(p.id);
								return (
									<button
										key={p.id}
										type="button"
										onClick={() => {
											onFilter(p.id);
											setFiltersOpen(false);
										}}
										className={`flex w-full items-center justify-between rounded-chip px-2.5 py-1.5 text-left font-medium transition-colors ${
											active ? "bg-rose-500/20 text-rose-300" : "text-zinc-300 hover:bg-white/10 hover:text-white"
										}`}
									>
										<span>{t(p.label)}</span>
										{active && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
									</button>
								);
							})}
						</div>
					)}
				</div>

				{/* Lyrics Button */}
				<button
					type="button"
					onClick={onToggleLyrics}
					title={t("studio.dock.viewLyrics")}
					className={`flex h-8 w-8 items-center justify-center rounded-chip border transition-colors ${
						activeTab === "lyrics"
							? "border-rose-500/40 bg-rose-500/15 text-rose-300"
							: "border-white/5 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
					}`}
				>
					<Mic2 className="h-3.5 w-3.5" />
				</button>

				{/* Queue Button */}
				<button
					type="button"
					onClick={onToggleQueue}
					title={t("studio.dock.viewQueue")}
					className={`flex h-8 items-center gap-2 rounded-chip border px-2.5 text-xs font-medium transition-colors ${
						activeTab === "queue"
							? "border-rose-500/40 bg-rose-500/15 text-rose-300"
							: "border-white/5 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
					}`}
				>
					<ListMusic className="h-3.5 w-3.5" />
					<span className="hidden md:inline font-mono text-[11px]">{state.queue.length}</span>
				</button>

				{/* Volume Slider */}
				<div className="hidden lg:flex items-center gap-2 pl-2">
					<button
						type="button"
						onClick={() => {
							const target = volumeDraft === 0 ? 100 : 0;
							setVolumeDraft(target);
							onVolume(target);
						}}
						className="text-zinc-400 hover:text-white"
					>
						<VolumeIcon className="h-4 w-4" />
					</button>

					<input
						type="range"
						min={0}
						max={150}
						step={5}
						value={volumeDraft}
						onChange={(e) => {
							const val = Number(e.target.value);
							setVolumeDraft(val);
							onVolume(val);
						}}
						className="h-1.5 w-20 cursor-pointer accent-rose-500 bg-zinc-800 rounded-full"
					/>
					<span className="font-mono text-[10px] text-zinc-400 w-7 text-right">{volumeDraft}%</span>
				</div>
			</div>
		</footer>
	);
}
