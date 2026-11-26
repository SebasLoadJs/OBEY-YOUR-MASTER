import {
	useMutation,
	useQuery,
	useQueryClient,
	type UseMutationResult,
	type UseQueryResult,
} from "@tanstack/react-query";
import {
	applyMusicTick,
	type MusicPatch,
	type MusicPlayerSnapshot,
	type MusicPlayerTick,
	type MusicSettings,
	newerMusicSnapshot,
} from "@testify/shared";
import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { useDocumentMutation } from "@/hooks/useDocumentMutation";
import { api, readCsrfCookie } from "@/lib/api";
import { keys } from "@/lib/queries";

export type MusicPlayerAction =
	| { action: "play"; query: string; source?: string; voiceChannelId?: string; next?: boolean }
	| { action: "pause" | "resume" | "skip" | "previous" | "stop" | "shuffle" | "clear" | "replay" }
	| { action: "loop"; mode: "none" | "track" | "queue" }
	| { action: "remove"; position: number }
	| { action: "volume"; percent: number }
	| { action: "seek"; position: number }
	| { action: "jump"; position: number }
	| { action: "move"; from: number; to: number }
	| { action: "autoplay"; enabled?: boolean }
	| { action: "filter"; preset: string }
	| { action: "speed"; rate: number }
	| { action: "pitch"; rate: number };

export interface LyricsResponse {
	synced: boolean;
	lines: { ms: number; text: string }[];
	plain: string | null;
	source: "node" | "lrclib" | null;
}

export interface LibraryTrackItem {
	trackId?: string;
	uri: string;
	title: string;
	author: string;
	artworkUrl: string | null;
	length: number;
	sourceName: string;
	plays?: number;
}

const playerKey = (guildId: string) => [...keys.guild(guildId).music(), "player"] as const;

export function useMusic(guildId: string): UseQueryResult<MusicSettings> {
	return useQuery({
		queryKey: keys.guild(guildId).music(),
		queryFn: () => api.get<MusicSettings>(`/guilds/${guildId}/music`),
	});
}

export function useSaveMusic(guildId: string): UseMutationResult<MusicSettings, Error, MusicPatch> {
	return useDocumentMutation(
		keys.guild(guildId).music(),
		(body: MusicPatch) => api.patch<MusicSettings>(`/guilds/${guildId}/music`, body),
		[keys.guild(guildId).overview()],
	);
}

export function useMusicPlayer(
	guildId: string,
): UseQueryResult<MusicPlayerSnapshot> & { realtime: "connecting" | "connected" | "disconnected" } {
	const queryClient = useQueryClient();
	const key = useMemo(() => playerKey(guildId), [guildId]);
	const [realtime, setRealtime] = useState<"connecting" | "connected" | "disconnected">("connecting");

	useEffect(() => {
		if (!guildId) return;
		setRealtime("connecting");
		const socket = io({
			path: "/socket.io",
			transports: ["websocket", "polling"],
			withCredentials: true,
			auth: { guildId, csrf: readCsrfCookie() },
		});
		socket.on("connect", () => {
			setRealtime("connected");
			void queryClient.invalidateQueries({ queryKey: key });
		});
		socket.on("disconnect", () => setRealtime("disconnected"));
		socket.on("connect_error", () => setRealtime("disconnected"));

		socket.on("music:state", (incoming: MusicPlayerSnapshot) => {
			queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => newerMusicSnapshot(current ?? null, incoming));
		});

		socket.on("music:tick", (tick: MusicPlayerTick) => {
			queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => {
				const result = applyMusicTick(current ?? null, tick);
				if (result.kind === "applied") return result.snapshot;
				queueMicrotask(() => void queryClient.invalidateQueries({ queryKey: key }));
				return current;
			});
		});

		return () => {
			socket.disconnect();
		};
	}, [guildId, key, queryClient]);

	const query = useQuery({
		queryKey: key,
		queryFn: () => api.get<MusicPlayerSnapshot>(`/guilds/${guildId}/music/player`),
		retry: false,
	});
	return { ...query, realtime };
}

export function useMusicAction(
	guildId: string,
): UseMutationResult<{ snapshot: MusicPlayerSnapshot }, Error, MusicPlayerAction> {
	const queryClient = useQueryClient();
	const key = playerKey(guildId);

	return useMutation({
		mutationFn: (body: MusicPlayerAction) =>
			api.post<{ snapshot: MusicPlayerSnapshot }>(`/guilds/${guildId}/music/player/action`, body),
		onSuccess: ({ snapshot }) => {
			queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => newerMusicSnapshot(current ?? null, snapshot));
		},
	});
}

export function useMusicLyrics(guildId: string, title?: string, author?: string): UseQueryResult<LyricsResponse> {
	return useQuery({
		queryKey: [...playerKey(guildId), "lyrics", title ?? "", author ?? ""],
		queryFn: () => {
			const params = new URLSearchParams();
			if (title) params.set("title", title);
			if (author) params.set("author", author);
			return api.get<LyricsResponse>(`/guilds/${guildId}/music/player/lyrics?${params.toString()}`);
		},
		enabled: Boolean(title),
		retry: false,
	});
}

export function useMusicLikes(guildId: string, enabled = true): UseQueryResult<{ likes: LibraryTrackItem[] }> {
	return useQuery({
		queryKey: [...playerKey(guildId), "likes"],
		queryFn: () => api.get<{ likes: LibraryTrackItem[] }>(`/guilds/${guildId}/music/player/likes`),
		enabled,
	});
}

export function useToggleMusicLike(
	guildId: string,
): UseMutationResult<{ liked: boolean }, Error, LibraryTrackItem & { trackId: string }> {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (track: LibraryTrackItem & { trackId: string }) =>
			api.post<{ liked: boolean }>(`/guilds/${guildId}/music/player/likes/toggle`, track),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [...playerKey(guildId), "likes"] });
		},
	});
}

export function useMusicHistory(guildId: string, enabled = true): UseQueryResult<{ history: LibraryTrackItem[] }> {
	return useQuery({
		queryKey: [...playerKey(guildId), "history"],
		queryFn: () => api.get<{ history: LibraryTrackItem[] }>(`/guilds/${guildId}/music/player/history`),
		enabled,
	});
}

export interface PlaylistItem {
	name: string;
	tracks: { url: string; info?: { title?: string; author?: string } | null }[];
}

export function useMusicPlaylists(guildId: string, enabled = true): UseQueryResult<{ playlists: PlaylistItem[] }> {
	return useQuery({
		queryKey: [...playerKey(guildId), "playlists"],
		queryFn: () => api.get<{ playlists: PlaylistItem[] }>(`/guilds/${guildId}/music/player/playlists`),
		enabled,
	});
}

export function useAddPlaylistTrack(
	guildId: string,
): UseMutationResult<
	{ playlist: PlaylistItem | null },
	Error,
	{ name: string; track: LibraryTrackItem & { trackId: string } }
> {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (body) =>
			api.post<{ playlist: PlaylistItem | null }>(`/guilds/${guildId}/music/player/playlists`, body),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [...playerKey(guildId), "playlists"] });
		},
	});
}

export function useDeletePlaylist(guildId: string): UseMutationResult<{ deleted: boolean }, Error, string> {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (name: string) =>
			api.delete<{ deleted: boolean }>(`/guilds/${guildId}/music/player/playlists/${encodeURIComponent(name)}`),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: [...playerKey(guildId), "playlists"] });
		},
	});
}

export interface SearchTrackItem {
	title: string;
	author: string;
	uri: string | null;
	artworkUrl: string | null;
	length: number;
	elapsed: number;
	sourceName: string;
}

export function useMusicSearch(
	guildId: string,
	query: string,
	source?: string,
): UseQueryResult<{ tracks: SearchTrackItem[] }> {
	const trimmed = query.trim();
	return useQuery({
		queryKey: [...playerKey(guildId), "search", trimmed, source ?? "auto"],
		queryFn: () => {
			const params = new URLSearchParams();
			params.set("q", trimmed);
			if (source && source !== "auto") params.set("source", source);
			return api.get<{ tracks: SearchTrackItem[] }>(`/guilds/${guildId}/music/player/search?${params.toString()}`);
		},
		enabled: trimmed.length > 0,
		staleTime: 60_000,
	});
}

export interface AudioNodeInfo {
	id: string;
	host: string;
	port: number;
	secure: boolean;
	online: boolean;
	isNodeLink: boolean;
	stats: {
		players: number;
		playingPlayers: number;
		uptime: number;
		memory?: {
			used: number;
			free: number;
			allocated: number;
			reservable: number;
		};
		cpu?: {
			cores: number;
			systemLoad: number;
			lavalinkLoad: number;
		};
	} | null;
	latency: number | null;
}

export function useMusicNodes(guildId: string): UseQueryResult<{ nodes: AudioNodeInfo[] }> {
	return useQuery({
		queryKey: [...playerKey(guildId), "nodes"],
		queryFn: () => api.get<{ nodes: AudioNodeInfo[] }>(`/guilds/${guildId}/music/player/nodes`),
		refetchInterval: 15_000,
	});
}
