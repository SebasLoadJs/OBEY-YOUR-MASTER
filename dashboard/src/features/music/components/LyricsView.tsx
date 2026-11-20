import { Copy, Check, Disc3, Mic2, Music2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/primitives";
import { type LyricsResponse } from "@/features/music/useMusic";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

export function LyricsView({
	lyrics,
	isLoading,
	currentTrack,
	elapsedMs,
	onSeek,
}: {
	lyrics: LyricsResponse | null | undefined;
	isLoading: boolean;
	currentTrack: { title: string; author: string; artworkUrl?: string | null } | null;
	elapsedMs: number;
	onSeek?: (ms: number) => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const [copied, setCopied] = useState(false);
	const [autoScroll, setAutoScroll] = useState(true);
	const [userScrolling, setUserScrolling] = useState(false);
	const scrollRef = useRef<HTMLDivElement | null>(null);
	const activeLineRef = useRef<HTMLButtonElement | null>(null);
	const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const lines = lyrics?.lines ?? [];
	const isSynced = Boolean(lyrics?.synced && lines.length > 0);

	// Find the current active line index
	let activeIdx = -1;
	if (isSynced) {
		for (let i = 0; i < lines.length; i += 1) {
			const line = lines[i];
			if (line && line.ms <= elapsedMs) {
				activeIdx = i;
			}
		}
	}

	// Auto-scroll to active lyric line
	useEffect(() => {
		if (!autoScroll || userScrolling || !activeLineRef.current || !scrollRef.current) return;
		activeLineRef.current.scrollIntoView({
			behavior: "smooth",
			block: "center",
		});
	}, [activeIdx, autoScroll, userScrolling]);

	useEffect(() => {
		return () => {
			if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
		};
	}, []);

	const markManualScroll = () => {
		setUserScrolling(true);
		if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
		resumeTimerRef.current = setTimeout(() => setUserScrolling(false), 4500);
	};

	const copyToClipboard = () => {
		const text = isSynced ? lines.map((l) => l.text).join("\n") : (lyrics?.plain ?? "");
		if (!text) return;
		void navigator.clipboard.writeText(text).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		});
	};

	if (!currentTrack) {
		return (
			<Card className="flex flex-col items-center justify-center py-16 text-center">
				<Disc3 className="mb-3 h-10 w-10 text-zinc-600 animate-spin" />
				<h4 className="text-base font-semibold text-white">{t("music.live.lyricsNeedTrack")}</h4>
				<p className="mt-1 text-xs text-zinc-500">{t("studio.lyrics.needTrackBody")}</p>
			</Card>
		);
	}

	if (isLoading) {
		return (
			<Card className="flex flex-col items-center justify-center py-16 text-center">
				<Mic2 className="mb-3 h-10 w-10 text-rose-500 animate-bounce" />
				<h4 className="text-base font-semibold text-white">{t("music.live.lyricsLoading")}</h4>
				<p className="mt-1 text-xs text-zinc-500">{t("studio.lyrics.searching", { title: currentTrack.title })}</p>
			</Card>
		);
	}

	if (!lyrics || (!lyrics.plain && lines.length === 0)) {
		return (
			<Card className="flex flex-col items-center justify-center py-16 text-center">
				<Music2 className="mb-3 h-10 w-10 text-zinc-600" />
				<h4 className="text-base font-semibold text-white">{t("music.live.lyricsEmpty")}</h4>
				<p className="mt-1 text-xs text-zinc-500">{t("studio.lyrics.emptyBody", { title: currentTrack.title })}</p>
			</Card>
		);
	}

	return (
		<div className="relative flex flex-col overflow-hidden rounded-card border border-white/10 bg-[#0d0d12]/90 p-5 shadow-2xl backdrop-blur-md">
			{currentTrack.artworkUrl && (
				<div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
					<img
						src={currentTrack.artworkUrl}
						alt=""
						className="h-full w-full scale-125 object-cover opacity-25 blur-[90px] saturate-150"
					/>
					<div className="absolute inset-0 bg-gradient-to-b from-black/50 via-[#0d0d12]/70 to-black/85" />
				</div>
			)}
			<div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-tile bg-rose-500/10 text-rose-400">
						<Mic2 className="h-5 w-5" />
					</div>
					<div>
						<h3 className="text-base font-bold text-white">{currentTrack.title}</h3>
						<p className="text-xs text-zinc-400">{currentTrack.author}</p>
					</div>
				</div>

				<div className="flex items-center gap-2">
					{isSynced && (
						<button
							type="button"
							onClick={() => setAutoScroll((prev) => !prev)}
							className={`rounded-chip border px-2.5 py-1 text-xs font-medium transition-colors ${
								autoScroll
									? "border-rose-500/40 bg-rose-500/10 text-rose-300"
									: "border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10"
							}`}
						>
							{t("studio.lyrics.autoScroll", { state: autoScroll ? t("studio.lyrics.on") : t("studio.lyrics.off") })}
						</button>
					)}

					<button
						type="button"
						onClick={copyToClipboard}
						className="flex items-center gap-2 rounded-chip border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
					>
						{copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
						<span>{copied ? t("studio.lyrics.copied") : t("studio.lyrics.copy")}</span>
					</button>
				</div>
			</div>

			<div
				ref={scrollRef}
				onWheel={markManualScroll}
				onTouchStart={markManualScroll}
				className="relative z-10 mt-4 max-h-[500px] overflow-y-auto px-2 py-4 space-y-3 font-sans text-center transition-all select-none"
			>
				{isSynced ? (
					lines.map((line, idx) => {
						const isActive = idx === activeIdx;
						const isPast = activeIdx !== -1 && idx < activeIdx;
						const distance = activeIdx !== -1 ? Math.abs(idx - activeIdx) : idx;
						const inactiveBlur = userScrolling
							? "blur-0 opacity-85"
							: isPast
								? "blur-[0.5px] opacity-60 hover:blur-0 hover:opacity-95"
								: distance >= 4
									? "blur-[1.2px] opacity-55 hover:blur-0 hover:opacity-95"
									: "opacity-80 hover:opacity-100";

						return (
							<button
								key={idx}
								ref={isActive ? activeLineRef : null}
								type="button"
								onClick={() => onSeek?.(line.ms)}
								className={`group w-full rounded-card px-4 py-2 text-center transition-all duration-300 cursor-pointer ${
									isActive
										? "scale-105 bg-rose-500/20 font-bold text-white shadow-md ring-1 ring-rose-500/35 text-lg sm:text-xl"
										: `${inactiveBlur} text-zinc-200 text-base`
								}`}
							>
								<span className="block">{line.text || "♪ ♪ ♪"}</span>
								<span className="mt-0.5 block text-[10px] font-mono text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity">
									{t("studio.lyrics.clickToSkip", { time: formatMs(line.ms) })}
								</span>
							</button>
						);
					})
				) : (
					<div className="whitespace-pre-line text-sm leading-relaxed text-zinc-300">{lyrics.plain}</div>
				)}
			</div>
		</div>
	);
}
