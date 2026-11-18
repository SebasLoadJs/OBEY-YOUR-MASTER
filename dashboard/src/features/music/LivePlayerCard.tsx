import { type MusicPlayerSnapshot } from "@testify/shared";
import { useState } from "react";
import { Refusal } from "@/components/form";
import { Badge, Button, Card } from "@/components/primitives";
import {
	useAddPlaylistTrack,
	useDeletePlaylist,
	useMusicAction,
	useMusicHistory,
	useMusicLikes,
	useMusicLyrics,
	useMusicPlayer,
	useMusicPlaylists,
	useToggleMusicLike,
} from "@/features/music/useMusic";
import { ApiError } from "@/lib/api";

type PlayerTab = "queue" | "lyrics" | "likes" | "playlists" | "history";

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

export function LivePlayerCard({ guildId }: { guildId: string }): React.JSX.Element {
	const player = useMusicPlayer(guildId);
	const action = useMusicAction(guildId);
	const toggleLike = useToggleMusicLike(guildId);
	const addPlaylistTrack = useAddPlaylistTrack(guildId);
	const deletePlaylist = useDeletePlaylist(guildId);
	const [tab, setTab] = useState<PlayerTab>("queue");
	const [query, setQuery] = useState("");
	const [playlistName, setPlaylistName] = useState("");
	const [voiceChannelId, setVoiceChannelId] = useState("");

	const current = player.data?.current ?? null;
	const lyrics = useMusicLyrics(guildId, tab === "lyrics" ? current?.title : undefined, current?.author);
	const likes = useMusicLikes(guildId, tab === "likes" || current !== null);
	const playlists = useMusicPlaylists(guildId, tab === "playlists");
	const history = useMusicHistory(guildId, tab === "history");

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
	const busy = action.isPending;
	const currentId = current ? (current.uri ?? current.title) : "";
	const isLiked = Boolean(
		current && likes.data?.likes.some((item) => item.trackId === currentId || item.uri === current.uri),
	);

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

	const activeLine = lyrics.data?.synced ? activeLyricIndex(lyrics.data.lines, current?.elapsed ?? 0) : -1;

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
					<Button
						variant="secondary"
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
					>
						{isLiked ? "Liked" : "Like"}
					</Button>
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

			<div role="tablist" aria-label="Player sections" className="border-border flex flex-wrap gap-2 border-t pt-3">
				{(["queue", "lyrics", "likes", "playlists", "history"] as const).map((item) => (
					<Button
						key={item}
						role="tab"
						aria-selected={tab === item}
						variant={tab === item ? "primary" : "ghost"}
						onClick={() => setTab(item)}
					>
						{item === "queue"
							? `Queue (${String(state.queueTotal)})`
							: item === "lyrics"
								? "Lyrics"
								: item === "likes"
									? "Likes"
									: item === "playlists"
										? "Playlists"
										: "History"}
					</Button>
				))}
			</div>

			{tab === "queue" ? (
				state.queue.length > 0 ? (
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
				) : (
					<p className="text-muted-foreground text-sm">Queue is empty.</p>
				)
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
					<div className="relative max-h-64 space-y-1.5 overflow-y-auto text-sm">
						{!current ? (
							<p className="text-muted-foreground">Play a track to load lyrics.</p>
						) : lyrics.isPending ? (
							<p className="text-muted-foreground">Loading lyrics…</p>
						) : lyrics.data?.synced && lyrics.data.lines.length > 0 ? (
							lyrics.data.lines.map((line, index) => (
								<p
									key={`${String(line.ms)}-${String(index)}`}
									className={index === activeLine ? "text-foreground font-semibold" : "text-muted-foreground"}
								>
									{line.text}
								</p>
							))
						) : lyrics.data?.plain ? (
							<pre className="whitespace-pre-wrap font-sans text-sm">{lyrics.data.plain}</pre>
						) : (
							<p className="text-muted-foreground">No lyrics found for this track.</p>
						)}
					</div>
				</div>
			) : null}

			{tab === "likes" ? (
				likes.data && likes.data.likes.length > 0 ? (
					<ul className="divide-border divide-y text-sm">
						{likes.data.likes.slice(0, 15).map((item, index) => (
							<li key={`${item.uri}-${String(index)}`} className="flex items-center justify-between gap-2 py-1.5">
								<span className="truncate">
									{item.title} — {item.author}
								</span>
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
									Play
								</Button>
							</li>
						))}
					</ul>
				) : (
					<p className="text-muted-foreground text-sm">No liked songs yet.</p>
				)
			) : null}

			{tab === "playlists" ? (
				<div className="space-y-3">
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
								Playlist name
							</label>
							<input
								id="music-playlist-name"
								type="text"
								value={playlistName}
								onChange={(e) => setPlaylistName(e.target.value)}
								placeholder="Save current track to playlist…"
								className="border-border bg-background min-w-[200px] flex-1 rounded-card border px-3 py-2 text-sm"
							/>
							<Button type="submit" disabled={addPlaylistTrack.isPending || playlistName.trim().length === 0}>
								Save to playlist
							</Button>
						</form>
					) : null}
					{playlists.data && playlists.data.playlists.length > 0 ? (
						<ul className="divide-border divide-y text-sm">
							{playlists.data.playlists.map((pl) => (
								<li key={pl.name} className="flex items-center justify-between gap-2 py-1.5">
									<span className="truncate font-medium">
										{pl.name} ({String(pl.tracks.length)} tracks)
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
												Play first
											</Button>
										) : null}
										<Button
											variant="ghost"
											disabled={deletePlaylist.isPending}
											onClick={() => deletePlaylist.mutate(pl.name)}
										>
											Delete
										</Button>
									</div>
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted-foreground text-sm">No playlists saved yet.</p>
					)}
				</div>
			) : null}

			{tab === "history" ? (
				history.data && history.data.history.length > 0 ? (
					<ul className="divide-border divide-y text-sm">
						{history.data.history.slice(0, 15).map((item, index) => (
							<li key={`${item.uri}-${String(index)}`} className="flex items-center justify-between gap-2 py-1.5">
								<span className="truncate">
									{item.title} — {item.author} ({String(item.plays ?? 1)}×)
								</span>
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
									Play
								</Button>
							</li>
						))}
					</ul>
				) : (
					<p className="text-muted-foreground text-sm">No playback history yet.</p>
				)
			) : null}

			<Refusal error={action.error} />
		</Card>
	);
}
