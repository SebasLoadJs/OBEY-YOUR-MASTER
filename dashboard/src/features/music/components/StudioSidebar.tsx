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
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

export type StudioTab = "home" | "search" | "queue" | "lyrics" | "likes" | "playlists" | "history" | "nodes";

export function StudioSidebar({
	guildId,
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
		{ id: "home", label: "Inicio", icon: Home },
		{ id: "search", label: "Explorar catálogo", icon: Search },
		{ id: "queue", label: t("music.live.tabQueue", { count: queueLength }), icon: ListMusic, count: queueLength },
		{ id: "lyrics", label: t("music.live.tabLyrics"), icon: Mic2 },
		{ id: "likes", label: t("music.live.tabLikes"), icon: Heart },
		{ id: "playlists", label: t("music.live.tabPlaylists"), icon: ListPlus },
		{ id: "history", label: t("music.live.tabHistory"), icon: Clock },
		{ id: "nodes", label: "Nodos de audio", icon: Radio },
	];

	return (
		<aside aria-label="Navegación del estudio" className="flex flex-col justify-between rounded-card border border-white/10 bg-[#0d0d12]/95 p-3 shadow-xl backdrop-blur-md">
			<div className="space-y-4">
				{/* Studio Header Brand */}
				<div className="flex items-center justify-between border-b border-white/10 pb-3 px-1">
					<div className="flex items-center gap-2">
						<div className="flex h-7 w-7 items-center justify-center rounded-chip bg-rose-500/20 text-rose-400">
							<Headphones className="h-4 w-4" />
						</div>
						<span className="text-sm font-bold tracking-tight text-white">
							OBEY <span className="text-rose-500">Studio</span>
						</span>
					</div>

					{onToggleDjMode && (
						<button
							type="button"
							onClick={onToggleDjMode}
							title="Configurar Roles DJ y Permisos"
							className={`flex h-7 items-center gap-2 rounded-chip border px-2 text-[11px] font-medium transition-colors ${
								isDjMode
									? "border-rose-500/40 bg-rose-500/20 text-rose-300"
									: "border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
							}`}
						>
							<Sliders className="h-3 w-3" />
							<span>{isDjMode ? "Estudio" : "Ajustes DJ"}</span>
						</button>
					)}
				</div>

				{/* Navigation Links */}
				<div role="tablist" aria-label="Navegación del Estudio" className="flex flex-col gap-1">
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
								className={`flex items-center justify-between rounded-chip px-3 py-2 text-xs font-medium transition-all ${
									isActive
										? "bg-rose-500/15 text-rose-300 font-semibold shadow-sm ring-1 ring-rose-500/30"
										: "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
								}`}
							>
								<div className="flex items-center gap-2">
									<Icon className={`h-4 w-4 ${isActive ? "text-rose-400" : "text-zinc-500"}`} />
									<span>{item.label}</span>
								</div>

								{typeof item.count === "number" && item.count > 0 && (
									<span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
										{item.count}
									</span>
								)}
							</button>
						);
					})}
				</div>
			</div>

			{/* Bottom: Voice Channel Selector */}
			<div className="mt-4 border-t border-white/10 pt-3">
				<label htmlFor="studio-voice-select" className="mb-1.5 block text-[11px] font-medium text-zinc-400">
					Canal de voz
				</label>
				{voiceChannels.length > 0 ? (
					<select
						id="studio-voice-select"
						aria-label="Seleccionar canal de voz"
						value={selectedVoiceId}
						onChange={(e) => onSelectVoice(e.target.value)}
						className="h-8 w-full rounded-chip border border-white/10 bg-zinc-900/90 px-2 text-xs text-white focus:border-rose-500/50 focus:outline-none"
					>
						{voiceChannels.map((vc) => (
							<option key={vc.id} value={vc.id} className="bg-zinc-900 text-white">
								🔊 {vc.name}
							</option>
						))}
					</select>
				) : (
					<div className="flex h-8 items-center rounded-chip border border-white/5 bg-white/[0.02] px-2 text-[11px] text-zinc-500">
						Sin canales de voz activos
					</div>
				)}

				{guildId && (
					<Link
						to={`/guilds/${guildId}`}
						className="mt-3 flex items-center justify-center gap-2 rounded-chip border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
					>
						<ArrowLeft className="h-3.5 w-3.5" />
						<span>Volver al panel</span>
					</Link>
				)}
			</div>
		</aside>
	);
}
