import { type MusicPlayerSnapshot } from "@testify/shared";
import { useState } from "react";
import { Refusal } from "@/components/form";
import { Badge, Button, Card } from "@/components/primitives";
import { useMusicAction, useMusicPlayer } from "@/features/music/useMusic";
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

export function LivePlayerCard({ guildId }: { guildId: string }): React.JSX.Element {
	const player = useMusicPlayer(guildId);
	const action = useMusicAction(guildId);
	const [query, setQuery] = useState("");
	const [voiceChannelId, setVoiceChannelId] = useState("");

	if (player.isError) {
		const unavailable = player.error instanceof ApiError && player.error.code === "music_unavailable";
		return (
			<Card className="mb-6">
				<h2 className="text-base font-semibold">Live player</h2>
				<p className="text-muted-foreground mt-1 text-sm">
					{unavailable
						? "Audio nodes are not configured on this bot yet."
						: player.error instanceof Error
							? player.error.message
							: "Could not load live player state."}
				</p>
			</Card>
		);
	}

	if (player.isPending) {
		return (
			<Card className="mb-6">
				<h2 className="text-base font-semibold">Live player</h2>
				<p className="text-muted-foreground mt-1 text-sm">Connecting to live audio state…</p>
			</Card>
		);
	}

	const state = player.data;
	const current = state.current;
	const busy = action.isPending;

	const submitPlay = (event: React.FormEvent) => {
		event.preventDefault();
		const trimmed = query.trim();
		if (!trimmed) return;
		const channel = voiceChannelId.trim();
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

	return (
		<Card className="mb-6 space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-base font-semibold">Live player</h2>
					<p className="text-muted-foreground text-xs">
						Session {state.sessionId.slice(0, 8)} · rev {state.revision}
					</p>
				</div>
				<Badge>{state.status}</Badge>
			</div>

			{current ? (
				<div className="border-border bg-muted/30 flex flex-wrap items-center gap-4 rounded-card border p-3">
					{current.artworkUrl ? (
						<img src={current.artworkUrl} alt="" className="h-14 w-14 rounded-card object-cover" />
					) : null}
					<div className="min-w-0 flex-1">
						<p className="truncate font-medium">{current.title}</p>
						<p className="text-muted-foreground truncate text-sm">
							{current.author} · {formatMs(current.elapsed)} / {formatMs(current.length)}
						</p>
					</div>
				</div>
			) : (
				<p className="text-muted-foreground text-sm">Nothing is playing right now.</p>
			)}

			<div className="flex flex-wrap gap-2">
				<Button variant="secondary" disabled={busy || !current} onClick={() => action.mutate({ action: "previous" })}>
					Previous
				</Button>
				<Button
					variant="primary"
					disabled={busy || !current}
					onClick={() => action.mutate({ action: state.paused ? "resume" : "pause" })}
				>
					{state.paused ? "Resume" : "Pause"}
				</Button>
				<Button variant="secondary" disabled={busy || !current} onClick={() => action.mutate({ action: "skip" })}>
					Skip
				</Button>
				<Button
					variant="secondary"
					disabled={busy || state.status === "disconnected"}
					onClick={() => action.mutate({ action: "loop", mode: nextLoopMode(state.loop) })}
				>
					Loop: {state.loop}
				</Button>
				<Button
					variant="secondary"
					disabled={busy || state.queueTotal < 2}
					onClick={() => action.mutate({ action: "shuffle" })}
				>
					Shuffle
				</Button>
				<Button
					variant="destructive"
					disabled={busy || state.status === "disconnected"}
					onClick={() => action.mutate({ action: "stop" })}
				>
					Stop
				</Button>
			</div>

			<form onSubmit={submitPlay} className="flex flex-wrap gap-2">
				<label className="sr-only" htmlFor="music-play-query">
					Song or URL
				</label>
				<input
					id="music-play-query"
					type="text"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder="Search song or paste URL…"
					className="border-border bg-background min-w-[200px] flex-1 rounded-card border px-3 py-2 text-sm"
				/>
				{!state.voiceChannelId ? (
					<>
						<label className="sr-only" htmlFor="music-voice-channel">
							Voice channel ID
						</label>
						<input
							id="music-voice-channel"
							type="text"
							value={voiceChannelId}
							onChange={(e) => setVoiceChannelId(e.target.value)}
							placeholder="Voice channel ID"
							className="border-border bg-background w-44 rounded-card border px-3 py-2 text-sm"
						/>
					</>
				) : null}
				<Button type="submit" disabled={busy || query.trim().length === 0}>
					Play
				</Button>
			</form>

			{state.queue.length > 0 ? (
				<div className="space-y-1">
					<p className="text-muted-foreground text-xs font-medium">Up next ({state.queueTotal})</p>
					<ul className="divide-border divide-y text-sm">
						{state.queue.slice(0, 10).map((track, index) => (
							<li key={`${track.title}-${String(index)}`} className="flex items-center justify-between gap-2 py-1.5">
								<span className="truncate">
									{index + 1}. {track.title} — {track.author}
								</span>
								<Button
									variant="ghost"
									disabled={busy}
									onClick={() => action.mutate({ action: "remove", position: index + 1 })}
								>
									Remove
								</Button>
							</li>
						))}
					</ul>
				</div>
			) : null}

			<Refusal error={action.error} />
		</Card>
	);
}
