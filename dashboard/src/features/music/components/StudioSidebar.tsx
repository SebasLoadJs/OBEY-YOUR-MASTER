import { motion } from "framer-motion";
import {
	ArrowLeft,
	Clock,
	Headphones,
	Heart,
	Home,
	ListMusic,
	ListPlus,
	Mic2,
	Radio,
	Search,
	Sliders,
	Volume2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

export type StudioTab = "home" | "search" | "queue" | "lyrics" | "likes" | "playlists" | "history" | "nodes";

export function StudioSidebar({
	guildId,
	guildName,
	activeTab,
	onSelectTab,
	queueLength,
	voiceChannels,
	selectedVoiceId,
	onSelectVoice,
	isDjMode,
	onToggleDjMode,
}: {
	guildId?: string;
	guildName?: string | undefined;
	activeTab: StudioTab;
	onSelectTab: (tab: StudioTab) => void;
	queueLength: number;
	voiceChannels: Array<{ id: string; name: string }>;
	selectedVoiceId: string;
	onSelectVoice: (id: string) => void;
	isDjMode: boolean;
	onToggleDjMode?: (() => void) | undefined;
}): React.JSX.Element {
	const { t } = useTranslation();

	const navItems: Array<{ id: StudioTab; label: string; icon: typeof Home; count?: number }> = [
		{ id: "home", label: t("studio.sidebar.home"), icon: Home },
		{ id: "search", label: t("studio.sidebar.explore"), icon: Search },
		{ id: "queue", label: t("music.live.tabQueue", { count: queueLength }), icon: ListMusic, count: queueLength },
		{ id: "lyrics", label: t("music.live.tabLyrics"), icon: Mic2 },
		{ id: "likes", label: t("music.live.tabLikes"), icon: Heart },
		{ id: "playlists", label: t("music.live.tabPlaylists"), icon: ListPlus },
		{ id: "history", label: t("music.live.tabHistory"), icon: Clock },
		{ id: "nodes", label: t("studio.sidebar.nodes"), icon: Radio },
	];

	return (
		<aside
			aria-label={t("studio.sidebar.navigation")}
			className="flex h-full w-full flex-col justify-between border-b border-white/[0.06] bg-[#0b0b0f] p-4 lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r"
		>
			<div className="space-y-4">
				{/* Brand Header */}
				<div className="flex items-center justify-between px-1">
					<div className="flex min-w-0 items-center gap-2">
						<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-tile bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-lg shadow-rose-500/20">
							<Headphones className="h-4 w-4" />
						</div>
						<div className="min-w-0">
							<p className="truncate text-sm font-extrabold tracking-tight text-white">
								{t("studio.sidebar.brandLead")} <span className="text-rose-500">{t("studio.sidebar.brandAccent")}</span>
							</p>
							{guildName && <p className="truncate text-[11px] text-zinc-500">{guildName}</p>}
						</div>
					</div>
				</div>

				{/* Navigation Links */}
				<div role="tablist" aria-label={t("studio.sidebar.navigation")} className="flex flex-col gap-1">
					{navItems.map((item) => {
						const Icon = item.icon;
						const isActive = activeTab === item.id;

						return (
							<button
								key={item.id}
								type="button"
								role="tab"
								aria-selected={isActive}
								aria-label={item.label}
								onClick={() => onSelectTab(item.id)}
								className={`relative flex items-center justify-between rounded-tile px-3 py-2 text-xs font-medium transition-colors ${
									isActive ? "text-white font-semibold" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
								}`}
							>
								{isActive && (
									<motion.span
										layoutId="studio-nav-pill"
										transition={{ type: "spring", stiffness: 380, damping: 32 }}
										className="absolute inset-0 rounded-tile bg-white/[0.08] ring-1 ring-white/[0.08]"
									/>
								)}
								<div className="relative z-10 flex items-center gap-3">
									<Icon className={`h-4 w-4 ${isActive ? "text-rose-400" : "text-zinc-500"}`} />
									<span>{item.label}</span>
								</div>

								{typeof item.count === "number" && item.count > 0 && (
									<span className="relative z-10 rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
										{item.count}
									</span>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{/* Bottom: Voice Channel + DJ Settings + Back to Panel */}
			<div className="mt-4 space-y-2 border-t border-white/[0.06] pt-4">
				<div>
					<label
						htmlFor="studio-voice-select"
						className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-500"
					>
						<Volume2 className="h-3 w-3" />
						<span>{t("studio.sidebar.voiceChannel")}</span>
					</label>
					{voiceChannels.length > 0 ? (
						<select
							id="studio-voice-select"
							aria-label={t("studio.sidebar.selectVoice")}
							value={selectedVoiceId}
							onChange={(e) => onSelectVoice(e.target.value)}
							className="h-8 w-full rounded-tile border border-white/[0.08] bg-white/[0.04] px-2 text-xs text-white focus:border-rose-500/50 focus:outline-none"
						>
							{voiceChannels.map((vc) => (
								<option key={vc.id} value={vc.id} className="bg-zinc-950 text-white">
									{vc.name}
								</option>
							))}
						</select>
					) : (
						<div className="flex h-8 items-center rounded-tile border border-white/[0.05] bg-white/[0.02] px-2 text-[11px] text-zinc-500">
							{t("studio.sidebar.noVoice")}
						</div>
					)}
				</div>

				{onToggleDjMode && (
					<button
						type="button"
						onClick={onToggleDjMode}
						className={`flex w-full items-center justify-center gap-2 rounded-tile border px-3 py-2 text-xs font-medium transition-colors ${
							isDjMode
								? "border-rose-500/40 bg-rose-500/15 text-rose-300"
								: "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07] hover:text-white"
						}`}
					>
						<Sliders className="h-3.5 w-3.5" />
						<span>{isDjMode ? t("studio.sidebar.hideDj") : t("studio.sidebar.djSettings")}</span>
					</button>
				)}

				{guildId && (
					<Link
						to={`/guilds/${guildId}`}
						className="flex w-full items-center justify-center gap-2 rounded-tile border border-white/[0.06] bg-transparent px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-white/[0.04] hover:text-white"
					>
						<ArrowLeft className="h-3.5 w-3.5" />
						<span>{t("studio.sidebar.backToPanel")}</span>
					</Link>
				)}
			</div>
		</aside>
	);
}
