import { AnimatePresence, motion } from "framer-motion";
import { Activity, CheckCircle2, Disc3, LayoutDashboard, Radio, Shield, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Card } from "@/components/primitives";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { type TranslationKey } from "@/i18n";

type ShowcaseTab = "music" | "logs" | "community";

const TABS: Record<
	ShowcaseTab,
	{
		label: TranslationKey;
		badge: TranslationKey;
		title: TranslationKey;
		subtitle: TranslationKey;
		items: readonly TranslationKey[];
		footnote: TranslationKey;
		icon: typeof Disc3;
	}
> = {
	music: {
		label: "site.platform.musicLabel",
		badge: "site.platform.musicBadge",
		title: "site.platform.musicTitle",
		subtitle: "site.platform.musicSubtitle",
		items: ["site.platform.musicItem1", "site.platform.musicItem2", "site.platform.musicItem3"],
		footnote: "site.platform.musicFootnote",
		icon: Disc3,
	},
	logs: {
		label: "site.platform.logsLabel",
		badge: "site.platform.logsBadge",
		title: "site.platform.logsTitle",
		subtitle: "site.platform.logsSubtitle",
		items: ["site.platform.logsItem1", "site.platform.logsItem2", "site.platform.logsItem3"],
		footnote: "site.platform.logsFootnote",
		icon: Shield,
	},
	community: {
		label: "site.platform.communityLabel",
		badge: "site.platform.communityBadge",
		title: "site.platform.communityTitle",
		subtitle: "site.platform.communitySubtitle",
		items: ["site.platform.communityItem1", "site.platform.communityItem2", "site.platform.communityItem3"],
		footnote: "site.platform.communityFootnote",
		icon: LayoutDashboard,
	},
};

const EQ_HEIGHTS = [0.45, 0.9, 0.6, 1, 0.5, 0.85, 0.4];

export function PlatformShowcase(): React.JSX.Element {
	const { t } = useTranslation();
	const [active, setActive] = useState<ShowcaseTab>("music");
	const reduced = usePrefersReducedMotion();
	const current = TABS[active];
	const CurrentIcon = current.icon;

	return (
		<section aria-labelledby="platform-showcase-heading" className="flex flex-col gap-6 py-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex flex-col gap-1">
					<span className="text-accent inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
						<Sparkles size={14} aria-hidden="true" />
						{t("site.platform.eyebrow")}
					</span>
					<h2 id="platform-showcase-heading" className="font-display text-2xl leading-tight font-bold tracking-tight">
						{t("site.platform.heading")}
					</h2>
				</div>

				<div role="tablist" aria-label={t("site.platform.tabsLabel")} className="flex flex-wrap gap-2">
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
								{t(tab.label)}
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
								<span className="bg-primary/15 text-accent rounded-chip inline-flex items-center gap-2 px-2.5 py-0.5 text-xs font-semibold">
									<Radio size={12} aria-hidden="true" />
									{t(current.badge)}
								</span>
								<span className="text-muted-foreground text-xs">{t(current.subtitle)}</span>
							</div>

							<h3 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{t(current.title)}</h3>

							<ul className="flex flex-col gap-2">
								{current.items.map((item) => (
									<li key={item} className="text-muted-foreground flex items-start gap-2 text-sm">
										<CheckCircle2 size={16} aria-hidden="true" className="text-accent mt-0.5 shrink-0" />
										<span>{t(item)}</span>
									</li>
								))}
							</ul>

							<p className="text-foreground/90 text-sm font-medium">{t(current.footnote)}</p>
						</div>

						<div className="border-border bg-muted/40 rounded-card flex flex-col gap-4 border p-4">
							<div className="flex items-center justify-between gap-2">
								<span className="inline-flex items-center gap-2 text-sm font-semibold">
									<CurrentIcon size={16} aria-hidden="true" className="text-accent" />
									{t(current.label)}
								</span>
								<span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
									<Activity size={12} aria-hidden="true" className="text-accent" />
									{t("site.platform.live")}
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
									{t("site.platform.exploreCommands")}
								</Link>
								<Link
									to="/status"
									className="border-border bg-card hover:bg-muted rounded-chip border px-3 py-1.5 text-xs font-medium transition-colors"
								>
									{t("site.platform.botStatus")}
								</Link>
								<Link
									to="/docs"
									className="border-border bg-card hover:bg-muted rounded-chip border px-3 py-1.5 text-xs font-medium transition-colors"
								>
									{t("site.platform.docs")}
								</Link>
							</div>
						</div>
					</motion.div>
				</AnimatePresence>
			</Card>
		</section>
	);
}
