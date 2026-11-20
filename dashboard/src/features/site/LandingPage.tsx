import commandList from "@repo/docs/commands.md?raw";
import { inviteUrl } from "@testify/shared";
import { motion } from "framer-motion";
import { ArrowRight, Disc3, Mic2, Shield, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { Button, Card, CARD_HEADING, SectionHeading, Skeleton } from "@/components/primitives";
import { featureLook } from "@/config/features";
import { useBot } from "@/features/auth/useBot";
import { useMe } from "@/features/auth/useMe";
import { withoutSwitchedOff } from "@/features/docs/commandList.utils";
import { Composer } from "@/features/site/components/Composer";
import { PlatformShowcase } from "@/features/site/components/PlatformShowcase";
import { paletteFrom } from "@/features/site/composer.utils";
import { FEATURES } from "@/features/site/landing.content";
import { useFeaturesOff } from "@/features/site/useFeaturesOff";
import { useSite } from "@/features/site/useSite";
import { usePageTitle } from "@/hooks/usePageTitle";
import { rememberedBotName } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { hardRedirect } from "@/lib/redirect";

const SECONDARY = cn(
	"bg-muted text-foreground hover:bg-muted/70 border-border rounded-card inline-flex min-h-11 items-center",
	"justify-center gap-2 border px-4 py-2 text-sm font-medium transition-colors duration-150",
	"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
);
const PRIMARY_LINK = cn(
	"bg-primary text-primary-foreground hover:bg-primary/90 rounded-card inline-flex min-h-11 items-center",
	"justify-center gap-2 px-4 py-2 text-sm font-medium transition-colors duration-150",
	"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
);
const SECTION_TITLE = "font-display text-2xl leading-tight font-bold tracking-tight";

export function LandingPage(): React.JSX.Element {
	const { t } = useTranslation();
	usePageTitle(t("landing.pageTitle"));
	const site = useSite();
	const bot = useBot();
	const featuresOff = useFeaturesOff();
	const palette = useMemo(() => paletteFrom(withoutSwitchedOff(commandList, featuresOff)), [featuresOff]);
	const features = FEATURES.filter((card) => card.feature === undefined || !featuresOff.has(card.feature));
	const name = bot.data?.name ?? rememberedBotName() ?? "";
	const invite = bot.data === undefined ? null : inviteUrl(bot.data.id);
	const erased = (useLocation().state as { erased?: boolean } | null)?.erased === true;

	return (
		<div className="mx-auto flex w-full max-w-6xl flex-col px-4 sm:px-6">
			<section
				aria-labelledby="landing-title"
				className="grid items-center gap-6 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:py-20 [&>*]:min-w-0"
			>
				<div className="flex flex-col gap-6">
					{erased && (
						<p role="status" className="bg-card border-border rounded-card border px-4 py-3 text-sm">
							{t("account.erased")}
						</p>
					)}
					<SectionHeading>{t("landing.eyebrow")}</SectionHeading>
					<h1
						id="landing-title"
						className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl"
					>
						{t("landing.title")}
					</h1>
					<p className="text-muted-foreground max-w-xl text-lg text-pretty">{t("landing.lede")}</p>

					{site.isPending ? (
						<Skeleton className="h-11 w-48" />
					) : site.data?.dashboard === true ? (
						<SignedInAware invite={invite} name={name} />
					) : (
						<div className="flex flex-wrap gap-3">
							{invite !== null && (
								<a href={invite} className={PRIMARY_LINK}>
									{t("landing.invite")}
								</a>
							)}
							<Link to="/commands" className={SECONDARY}>
								{t("nav.commands", "Comandos")}
							</Link>
						</div>
					)}
				</div>

				<Composer palette={palette} featuresOff={featuresOff} />
			</section>

			<PlatformShowcase />

			<section aria-labelledby="landing-features" className="flex flex-col gap-6 py-10">
				<h2 id="landing-features" className={SECTION_TITLE}>
					{t("landing.featuresTitle")}
				</h2>
				<ul className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>li]:min-w-0">
					{features.map((feature) => {
						const look = featureLook(feature.look);
						const Icon = look.icon;
						return (
							<li key={feature.look}>
								<Card className="flex h-full flex-col gap-3">
									<span className="rounded-field bg-muted flex size-10 items-center justify-center">
										<Icon size={20} aria-hidden="true" className={look.tint} />
									</span>
									<h3 className={CARD_HEADING}>{t(feature.titleKey)}</h3>
									<p className="text-muted-foreground text-sm">{t(feature.bodyKey)}</p>
								</Card>
							</li>
						);
					})}
				</ul>
			</section>

			<section aria-label="OBEY Studio y Control" className="grid gap-4 py-10 lg:grid-cols-2">
				<motion.div
					initial={{ opacity: 0, y: 12 }}
					whileInView={{ opacity: 1, y: 0 }}
					viewport={{ once: true, amount: 0.2 }}
					transition={{ duration: 0.28 }}
				>
					<Card className="flex h-full flex-col gap-4 border-rose-500/20 bg-gradient-to-br from-rose-500/10 via-transparent to-transparent">
						<div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
							<Disc3 size={16} aria-hidden="true" />
							<span>OBEY Music Studio</span>
						</div>
						<h2 className={SECTION_TITLE}>Música en vivo, Lyrics y Biblioteca personal</h2>
						<p className="text-muted-foreground text-sm">
							Controla la cola de tu servidor en tiempo real, explora tu historial y favoritos al estilo Spotify y canta
							con letras sincronizadas difuminadas estilo Apple Music.
						</p>
						<div className="mt-auto flex flex-wrap items-center gap-3 pt-2 text-xs text-muted-foreground">
							<span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1">
								<Mic2 size={13} className="text-rose-400" /> LRCLIB Sync
							</span>
							<span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1">
								<Sparkles size={13} className="text-rose-400" /> Multi-fuente
							</span>
						</div>
					</Card>
				</motion.div>

				<motion.div
					initial={{ opacity: 0, y: 12 }}
					whileInView={{ opacity: 1, y: 0 }}
					viewport={{ once: true, amount: 0.2 }}
					transition={{ duration: 0.28, delay: 0.06 }}
				>
					<Card className="flex h-full flex-col gap-4">
						<div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
							<Shield size={16} aria-hidden="true" />
							<span>Panel de Comunidad</span>
						</div>
						<h2 className={SECTION_TITLE}>Comandos, moderación y estado en un solo lugar</h2>
						<p className="text-muted-foreground text-sm">
							Administra roles DJ, bienvenida, tickets, economía, niveles y auditoría de tu servidor con permisos
							verificados de Discord.
						</p>
						<div className="mt-auto flex flex-wrap gap-3 pt-2">
							<Link to="/commands" className={SECONDARY}>
								Explorar comandos
								<ArrowRight size={14} aria-hidden="true" />
							</Link>
							<Link to="/status" className={SECONDARY}>
								Estado en vivo
							</Link>
						</div>
					</Card>
				</motion.div>
			</section>
		</div>
	);
}

function SignedInAware({ invite, name }: { invite: string | null; name: string }): React.JSX.Element {
	const { t } = useTranslation();
	const me = useMe();
	const signedIn = me.data !== null && me.data !== undefined;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap gap-3">
				{/* Until the session answers neither button is right, so the place is held rather than guessed. */}
				{me.isPending ? (
					<Skeleton className="h-11 w-48" />
				) : signedIn ? (
					<Link to="/guilds" className={PRIMARY_LINK}>
						{t("site.openDashboard")}
					</Link>
				) : (
					<Button
						onClick={() => {
							hardRedirect(`/api/auth/login?returnTo=${encodeURIComponent("/guilds")}`);
						}}
					>
						{t("auth.signInWith")}
					</Button>
				)}
				{invite !== null && (
					<a href={invite} className={SECONDARY}>
						{t("landing.invite")}
					</a>
				)}
			</div>
			{!me.isPending && !signedIn && (
				<p className="text-muted-foreground text-xs">
					<Trans
						i18nKey="auth.agree"
						values={{ name }}
						components={{
							terms: <Link to="/terms" className="hover:text-foreground underline" />,
							privacy: <Link to="/privacy" className="hover:text-foreground underline" />,
						}}
					/>
				</p>
			)}
		</div>
	);
}
