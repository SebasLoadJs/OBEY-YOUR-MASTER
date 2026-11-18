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
				let needsRefresh = false;
				queryClient.setQueryData<MusicPlayerSnapshot>(key, (current) => {
					const result = applyMusicTick(current ?? null, tick);
					if (result.kind === "applied") return result.snapshot;
					needsRefresh = true;
					return current;
				});
				if (needsRefresh) void queryClient.invalidateQueries({ queryKey: key });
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
