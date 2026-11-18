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
import { useEffect } from "react";
import { useDocumentMutation } from "@/hooks/useDocumentMutation";
import { api } from "@/lib/api";
import { keys } from "@/lib/queries";

export type MusicPlayerAction =
	| { action: "play"; query: string; voiceChannelId?: string; next?: boolean }
	| { action: "pause" | "resume" | "skip" | "previous" | "stop" | "shuffle" | "clear" }
	| { action: "loop"; mode: "none" | "track" | "queue" }
	| { action: "remove"; position: number }
	| { action: "volume"; percent: number }
	| { action: "seek"; position: number };

export interface LyricsResponse {
	synced: boolean;
	lines: { ms: number; text: string }[];
	plain: string | null;
	source: "lrclib" | null;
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

export function useMusicPlayer(guildId: string): UseQueryResult<MusicPlayerSnapshot> {
	const queryClient = useQueryClient();
	const key = playerKey(guildId);

	useEffect(() => {
		if (!guildId || typeof EventSource === "undefined") return;
		const source = new EventSource(`/api/guilds/${guildId}/music/player/stream`, { withCredentials: true });

		source.addEventListener("state", (event) => {
			try {
				const incoming = JSON.parse((event as MessageEvent<string>).data) as MusicPlayerSnapshot;
				queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => newerMusicSnapshot(current ?? null, incoming));
			} catch {
				// Ignore malformed SSE payloads and keep current snapshot.
			}
		});

		source.addEventListener("tick", (event) => {
			try {
				const tick = JSON.parse((event as MessageEvent<string>).data) as MusicPlayerTick;
				queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => {
					const result = applyMusicTick(current ?? null, tick);
					if (result.kind === "applied") return result.snapshot;
					queueMicrotask(() => void queryClient.invalidateQueries({ queryKey: key }));
					return current;
				});
			} catch {
				// Ignore malformed tick payloads.
			}
		});

		return () => source.close();
	}, [guildId, key, queryClient]);

	return useQuery({
		queryKey: key,
		queryFn: () => api.get<MusicPlayerSnapshot>(`/guilds/${guildId}/music/player`),
		retry: false,
	});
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
