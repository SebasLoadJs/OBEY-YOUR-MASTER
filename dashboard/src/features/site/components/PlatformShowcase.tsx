import { AnimatePresence, motion } from "framer-motion";
import { Activity, CheckCircle2, Disc3, LayoutDashboard, Radio, Shield, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Card } from "@/components/primitives";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

type ShowcaseTab = "music" | "logs" | "community";

const TABS: Record<
	ShowcaseTab,
	{
		label: string;
		badge: string;
		title: string;
		subtitle: string;
		items: readonly string[];
		accent: string;
		icon: typeof Disc3;
	}
> = {
	music: {
		label: "Estudio Musical",
		badge: "NyxLink · Multi-Nodo",
		title: "Audio sin cortes ni reinicios",
		subtitle: "Spotify · YouTube Music · Apple Music · SoundCloud",
		items: [
			"Cola sincronizada en tiempo real por Socket.IO con drag & drop",
			"Letras LRC sincronizadas línea por línea y filtros de audio en vivo",
			"Playlists personales, favoritos e historial compartidos por servidor",
		],
		accent: "Controla reproducción, volumen, filtros y nodos desde Discord o el navegador.",
		icon: Disc3,
	},
	logs: {
		label: "Logs y Auditoría",
		badge: "Cobertura por categoría",
		title: "Auditoría detallada en tu servidor",
		subtitle: "Mensajes · Miembros · Moderación · Voz",
		items: [
			"Rutas dedicadas por categoría con verificación de permisos de canal",
			"Casos de moderación ordenables y búsqueda instantánea con Ctrl+K",
			"Control granular de eventos y canales excluidos desde el panel",
		],
		accent: "Cada acción queda registrada con autor, motivo y contexto completo.",
		icon: Shield,
	},
	community: {
		label: "Comunidad y Panel",
		badge: "Canvas V6 · MongoDB",
		title: "Gestión completa en segundos",
		subtitle: "Bienvenida · Tickets · Niveles · Economía",
		items: [
			"Vista previa en vivo de tarjetas Canvas V6 de bienvenida y despedida",
			"Directorio virtualizado de miembros, tickets, AutoMod y sorteos",
			"Interfaz adaptable a escritorio y móvil con guardado validado",
		],
		accent: "Administra todo tu servidor desde un único panel en tiempo real.",
		icon: LayoutDashboard,
	},
};

const EQ_HEIGHTS = [0.45, 0.9, 0.6, 1, 0.5, 0.85, 0.4];

export function PlatformShowcase(): React.JSX.Element {
	const [active, setActive] = useState<ShowcaseTab>("music");
	const reduced = usePrefersReducedMotion();
	const current = TABS[active];
	const CurrentIcon = current.icon;

	return (
		<section aria-labelledby="platform-showcase-heading" className="flex flex-col gap-6 py-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex flex-col gap-1">
					<span className="text-primary inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
						<Sparkles size={14} aria-hidden="true" />
						Plataforma OBEY V7
					</span>
					<h2 id="platform-showcase-heading" className="font-display text-2xl leading-tight font-bold tracking-tight">
						Una sola plataforma para música, moderación y comunidad
					</h2>
				</div>

				<div role="tablist" aria-label="Vistas de plataforma" className="flex flex-wrap gap-2">
					{(Object.keys(TABS) as ShowcaseTab[]).map((key) => {
						const tab = TABS[key];
						const Icon = tab.icon;
						const selected = key === active;
						return (
							<button
								key={key}
								type="button"
								role="tab"
								aria-selected={selected}
								onClick={() => {
									setActive(key);
								}}
								className={`rounded-chip inline-flex items-center gap-2 border px-3 py-1.5 text-sm font-medium transition-colors duration-150 ${
									selected
										? "border-primary bg-primary/15 text-foreground"
										: "border-border bg-card text-muted-foreground hover:text-foreground"
								}`}
							>
								<Icon size={15} aria-hidden="true" />
								{tab.label}
							</button>
						);
					})}
				</div>
			</div>

			<Card className="border-primary/25 bg-card overflow-hidden">
				<AnimatePresence mode="wait">
					<motion.div
						key={active}
						role="tabpanel"
						initial={reduced ? false : { opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						exit={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
						transition={{ duration: 0.18 }}
						className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-center"
					>
						<div className="flex flex-col gap-4">
							<div className="flex flex-wrap items-center gap-2">
								<span className="bg-primary/15 text-primary rounded-chip inline-flex items-center gap-2 px-2.5 py-0.5 text-xs font-semibold">
									<Radio size={12} aria-hidden="true" />
									{current.badge}
								</span>
								<span className="text-muted-foreground text-xs">{current.subtitle}</span>
							</div>

							<h3 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{current.title}</h3>

							<ul className="flex flex-col gap-2">
								{current.items.map((item) => (
									<li key={item} className="text-muted-foreground flex items-start gap-2 text-sm">
										<CheckCircle2 size={16} aria-hidden="true" className="text-primary mt-0.5 shrink-0" />
										<span>{item}</span>
									</li>
								))}
							</ul>

							<p className="text-foreground/90 text-sm font-medium">{current.accent}</p>
						</div>

						<div className="border-border bg-muted/40 rounded-card flex flex-col gap-4 border p-4">
							<div className="flex items-center justify-between gap-2">
								<span className="inline-flex items-center gap-2 text-sm font-semibold">
									<CurrentIcon size={16} aria-hidden="true" className="text-primary" />
									{current.label}
								</span>
								<span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
									<Activity size={12} aria-hidden="true" className="text-primary" />
									En vivo
								</span>
							</div>

							<div aria-hidden="true" className="flex h-16 items-end justify-center gap-2 px-4">
								{EQ_HEIGHTS.map((height, index) => (
									<motion.span
										key={index}
										className="bg-primary/80 w-2 rounded-full"
										animate={
											reduced
												? { height: `${String(Math.round(height * 100))}%` }
												: {
														height: [
															`${String(Math.round(height * 35))}%`,
															`${String(Math.round(height * 100))}%`,
															`${String(Math.round(height * 45))}%`,
														],
													}
										}
										transition={{
											duration: 1.2 + index * 0.12,
											repeat: Infinity,
											ease: "easeInOut",
										}}
									/>
								))}
							</div>

							<div className="flex flex-wrap gap-2 pt-2">
								<Link
									to="/commands"
									className="border-border bg-card hover:bg-muted rounded-chip border px-3 py-1.5 text-xs font-medium transition-colors"
								>
									Explorar comandos
								</Link>
								<Link
									to="/status"
									className="border-border bg-card hover:bg-muted rounded-chip border px-3 py-1.5 text-xs font-medium transition-colors"
								>
									Estado del bot
								</Link>
								<Link
									to="/docs"
									className="border-border bg-card hover:bg-muted rounded-chip border px-3 py-1.5 text-xs font-medium transition-colors"
								>
									Documentación
								</Link>
							</div>
						</div>
					</motion.div>
				</AnimatePresence>
			</Card>
		</section>
	);
}
