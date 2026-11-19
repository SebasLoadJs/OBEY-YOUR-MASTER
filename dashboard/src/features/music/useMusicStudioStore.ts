import { create } from "zustand";
import { type StudioTab } from "@/features/music/components/StudioSidebar";

export type DiscoverySection = "all" | "history" | "likes" | "playlists";

interface MusicStudioState {
	tab: StudioTab;
	setTab: (tab: StudioTab) => void;
	discoverySection: DiscoverySection;
	setDiscoverySection: (section: DiscoverySection) => void;
}

/** Shared Music Studio UI state (kept separate from TanStack Query server state). */
export const useMusicStudioStore = create<MusicStudioState>((set) => ({
	tab: "home",
	setTab: (tab) => set({ tab }),
	discoverySection: "all",
	setDiscoverySection: (discoverySection) => set({ discoverySection }),
}));
