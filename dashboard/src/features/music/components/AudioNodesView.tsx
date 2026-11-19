import { Cpu, HardDrive, Radio, RefreshCw, Server, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/primitives";
import { useMusicNodes } from "@/features/music/useMusic";

function formatUptime(seconds: number): string {
	const days = Math.floor(seconds / 86_400);
	const hours = Math.floor((seconds % 86_400) / 3_600);
	const minutes = Math.floor((seconds % 3_600) / 60);
	if (days > 0) return `${days}d ${hours}h`;
	if (hours > 0) return `${hours}h ${minutes}m`;
	return `${minutes}m`;
}

function formatBytes(bytes: number): string {
	const mb = Math.round(bytes / (1024 * 1024));
	if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
	return `${mb} MB`;
}

export function AudioNodesView({ guildId }: { guildId: string }): React.JSX.Element {
	const { t } = useTranslation();
	const nodesQuery = useMusicNodes(guildId);
	const nodes = nodesQuery.data?.nodes ?? [];

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<div>
					<h3 className="text-base font-semibold text-white">{t("studio.nodes.title")}</h3>
					<p className="text-xs text-zinc-400">{t("studio.nodes.subtitle")}</p>
				</div>
				<button
					type="button"
					onClick={() => void nodesQuery.refetch()}
					disabled={nodesQuery.isFetching}
					className="flex items-center gap-2 rounded-card border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10 disabled:opacity-50"
				>
					<RefreshCw className={`h-3.5 w-3.5 ${nodesQuery.isFetching ? "animate-spin" : ""}`} />
					<span>{t("studio.nodes.refresh")}</span>
				</button>
			</div>

			{nodes.length === 0 ? (
				<Card className="flex flex-col items-center justify-center py-10 text-center">
					<Radio className="mb-2 h-8 w-8 text-zinc-600 animate-pulse" />
					<p className="text-sm font-medium text-zinc-300">{t("studio.nodes.loading")}</p>
					<p className="mt-1 text-xs text-zinc-500">{t("studio.nodes.loadingBody")}</p>
				</Card>
			) : (
				<div className="space-y-4">
					<Card className="border border-white/10 bg-zinc-950/80">
						<p className="mb-3 text-xs font-semibold text-zinc-300">{t("studio.nodes.latency")}</p>
						<div className="h-40 w-full">
							<ResponsiveContainer width="100%" height="100%">
								<BarChart
									data={nodes.map((n) => ({
										name: n.id,
										latency: n.latency ?? 0,
									}))}
								>
									<XAxis dataKey="name" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
									<YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} unit="ms" />
									<Tooltip
										contentStyle={{
											backgroundColor: "#111117",
											border: "1px solid rgba(255,255,255,0.1)",
											borderRadius: "12px",
											fontSize: "12px",
										}}
									/>
									<Bar dataKey="latency" fill="#e11d48" radius={[6, 6, 0, 0]} />
								</BarChart>
							</ResponsiveContainer>
						</div>
					</Card>

					<div className="grid gap-4 sm:grid-cols-2">
						{nodes.map((node) => {
							const isOnline = node.online;
							const ping = node.latency;
							const pingClass =
								ping === null
									? "text-zinc-500 bg-zinc-800/50 border-zinc-700/50"
									: ping <= 65
										? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
										: ping <= 140
											? "text-amber-400 bg-amber-500/10 border-amber-500/30"
											: "text-rose-400 bg-rose-500/10 border-rose-500/30";

							const memory = node.stats?.memory;
							const cpu = node.stats?.cpu;

							return (
								<Card
									key={node.id}
									className="relative overflow-hidden border border-white/10 bg-gradient-to-br from-zinc-900/90 to-zinc-950/90 shadow-lg backdrop-blur-md"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="flex items-center gap-2">
											<div className="flex h-9 w-9 items-center justify-center rounded-card border border-white/10 bg-white/5 text-rose-400">
												<Server className="h-4 w-4" />
											</div>
											<div>
												<h4 className="text-sm font-semibold text-white capitalize">{node.id}</h4>
												<p className="text-xs text-zinc-400 font-mono">
													{node.host}:{node.port}
												</p>
											</div>
										</div>

										<div className="flex items-center gap-2">
											<span
												className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-[11px] font-medium font-mono ${pingClass}`}
											>
												<span
													className={`h-1.5 w-1.5 rounded-full ${isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-500"}`}
												/>
												{isOnline
													? ping !== null
														? `${String(ping)}${t("studio.nodes.milliseconds")}`
														: t("studio.nodes.online")
													: t("studio.nodes.offline")}
											</span>
										</div>
									</div>

									{node.stats && (
										<div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/5 pt-3 text-xs">
											<div className="flex flex-col gap-1 rounded-card bg-white/[0.03] p-2">
												<span className="flex items-center gap-1 text-[11px] text-zinc-400">
													<Users className="h-3 w-3 text-zinc-500" />
													{t("studio.nodes.listeners")}
												</span>
												<span className="font-semibold text-white">
													{node.stats.playingPlayers} / {node.stats.players}
												</span>
											</div>

											<div className="flex flex-col gap-1 rounded-card bg-white/[0.03] p-2">
												<span className="flex items-center gap-1 text-[11px] text-zinc-400">
													<HardDrive className="h-3 w-3 text-zinc-500" />
													{t("studio.nodes.memory")}
												</span>
												<span className="font-semibold text-white">{memory ? formatBytes(memory.used) : "—"}</span>
											</div>

											<div className="flex flex-col gap-1 rounded-card bg-white/[0.03] p-2">
												<span className="flex items-center gap-1 text-[11px] text-zinc-400">
													<Cpu className="h-3 w-3 text-zinc-500" />
													{t("studio.nodes.cpu")}
												</span>
												<span className="font-semibold text-white">
													{cpu ? `${(cpu.lavalinkLoad * 100).toFixed(1)}%` : "—"}
												</span>
											</div>
										</div>
									)}

									{node.stats?.uptime && (
										<div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
											<span>
												{t("studio.nodes.uptime", { time: formatUptime(Math.floor(node.stats.uptime / 1000)) })}
											</span>
											{node.isNodeLink && <span className="text-zinc-600">{t("studio.nodes.nodelinkVersion")}</span>}
										</div>
									)}
								</Card>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
