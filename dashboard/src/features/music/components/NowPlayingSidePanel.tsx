import { Disc3, Heart, ListMusic, Mic2, Music2, Sparkles } from "lucide-react";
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
	const track = state?.current;
	const isPlaying = state?.status === "playing" && !state?.paused;
	const nextTrack = state?.queue?.[0];

	if (!state || !state.active || !track) {
		return (
			<aside aria-label="Detalles de la pista en reproducción" className="flex flex-col items-center justify-center rounded-card border border-white/10 bg-[#0d0d12]/95 p-6 text-center shadow-xl backdrop-blur-md">
				<div className="flex h-14 w-14 items-center justify-center rounded-tile bg-white/5 text-zinc-600">
					<Music2 className="h-7 w-7" />
				</div>
				<p className="mt-3 text-sm font-semibold text-white">Sala en silencio</p>
				<p className="mt-1 text-xs text-zinc-500">
					Elige una canción desde el buscador o la cola para activar el reproductor.
				</p>
			</aside>
		);
	}

	const syncedLines = lyrics?.lines ?? [];
	const previewLine = syncedLines.find((l) => l.ms >= (track.elapsed ?? 0))?.text || syncedLines[0]?.text;

	return (
		<aside aria-label="Detalles de la pista en reproducción" className="flex flex-col gap-4 rounded-card border border-white/10 bg-[#0d0d12]/95 p-4 shadow-xl backdrop-blur-md">
			<div className="flex items-center justify-between border-b border-white/10 pb-2">
				<div className="flex items-center gap-2 text-xs font-semibold text-white">
					<Sparkles className="h-3.5 w-3.5 text-rose-400" />
					<span>Ahora suena</span>
				</div>
				{isPlaying && <WaveformBars playing={true} />}
			</div>

			{/* Artwork + Title */}
			<div className="relative group overflow-hidden rounded-card border border-white/10 bg-zinc-900 shadow-lg">
				{track.artworkUrl ? (
					<img
						src={track.artworkUrl}
						alt={track.title}
						className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
					/>
				) : (
					<div className="flex aspect-square w-full items-center justify-center bg-zinc-800 text-zinc-600">
						<Disc3 className="h-16 w-16 animate-spin" />
					</div>
				)}

				<div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

				<div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
					<div className="min-w-0 flex-1">
						<span className="inline-flex items-center gap-1 rounded-chip bg-black/60 px-2 py-0.5 text-[10px] text-zinc-300 backdrop-blur-sm">
							<PlatformIcon source={track.sourceName} className="h-3 w-3" />
							<span className="capitalize">{track.sourceName}</span>
						</span>
						<h3 className="mt-1 truncate text-base font-bold text-white drop-shadow">
							♪ {track.title}
						</h3>
						<p className="truncate text-xs text-zinc-300 drop-shadow">
							{track.author}
						</p>
					</div>

					{onToggleLike && (
						<button
							type="button"
							onClick={onToggleLike}
							title={isLiked ? "Quitar de favoritos" : "Guardar en favoritos"}
							className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-chip border backdrop-blur-md transition-colors ${
								isLiked
									? "border-rose-500/40 bg-rose-500/20 text-rose-400"
									: "border-white/10 bg-black/40 text-zinc-300 hover:text-white"
							}`}
						>
							<Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
						</button>
					)}
				</div>
			</div>

			{/* Track Details & Requester */}
			<div className="flex items-center justify-between text-xs text-zinc-400 px-1">
				<span>Duración total</span>
				<span className="font-mono text-white">{formatMs(track.length)}</span>
			</div>
			{track.requester && (
				<div className="flex items-center justify-between text-xs text-zinc-400 px-1">
					<span>Añadido por</span>
					<span className="font-semibold text-rose-300">@{track.requester}</span>
				</div>
			)}

			{/* Mini Lyrics Preview Card */}
			<div className="rounded-card border border-white/5 bg-zinc-900/50 p-3">
				<div className="flex items-center justify-between text-xs font-medium text-zinc-300">
					<div className="flex items-center gap-2">
						<Mic2 className="h-3.5 w-3.5 text-rose-400" />
						<span>Letras</span>
					</div>
					<button
						type="button"
						onClick={onOpenLyrics}
						className="text-[11px] text-rose-400 hover:text-rose-300"
					>
						Ver completas
					</button>
				</div>
				<p className="mt-2 line-clamp-2 text-xs italic text-zinc-400">
					{previewLine ? `“${previewLine}”` : "Letras disponibles durante la reproducción."}
				</p>
			</div>

			{/* Next Up Card */}
			{nextTrack && (
				<div className="rounded-card border border-white/5 bg-zinc-900/50 p-3">
					<div className="flex items-center justify-between text-xs font-medium text-zinc-300">
						<div className="flex items-center gap-2">
							<ListMusic className="h-3.5 w-3.5 text-zinc-400" />
							<span>Siguiente en cola</span>
						</div>
						<button
							type="button"
							onClick={onOpenQueue}
							className="text-[11px] text-zinc-400 hover:text-zinc-200"
						>
							Ver cola ({state.queue.length})
						</button>
					</div>

					<div className="mt-2 flex items-center gap-2">
						{nextTrack.artworkUrl ? (
							<img
								src={nextTrack.artworkUrl}
								alt={nextTrack.title}
								className="h-9 w-9 shrink-0 rounded-tile object-cover shadow"
							/>
						) : (
							<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-zinc-800 text-zinc-500">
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
