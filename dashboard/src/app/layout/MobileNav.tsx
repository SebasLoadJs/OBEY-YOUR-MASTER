import { type DashboardUser, type ManageableGuild } from "@testify/shared";
import { Menu, Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Drawer } from "vaul";
import { Sidebar } from "@/app/layout/Sidebar";
import { BotMark } from "@/components/brand/BotMark";
import { Avatar } from "@/components/primitives";
import { type NavAudience } from "@/config/navigation";
import { type BotLook, BUILT_IN_BOT_NAME } from "@/lib/brand";

export function MobileNav({
	user,
	bot,
	guild,
	guilds,
	isOwner,
	mayGrant = false,
	open,
	onOpenChange,
	onSearch,
}: NavAudience & {
	user: DashboardUser | null;
	guilds: readonly ManageableGuild[];
	bot?: BotLook | undefined;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSearch: () => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const openerRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!open) return;

		// The page behind would otherwise take the swipe meant for the drawer.
		const scrolling = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		return () => {
			document.body.style.overflow = scrolling;
		};
	}, [open]);

	function close(): void {
		onOpenChange(false);
		openerRef.current?.focus();
	}

	return (
		<Drawer.Root direction="left" open={open} onOpenChange={onOpenChange}>
			<header className="border-border bg-sidebar flex items-center gap-3 border-b p-3 md:hidden">
				<Drawer.Trigger asChild>
					<button
						ref={openerRef}
						type="button"
						aria-expanded={open}
						aria-controls="mobile-nav"
						className="text-muted-foreground hover:text-foreground hover:bg-card/60 rounded-card p-2 transition-colors duration-150"
					>
						<Menu size={20} aria-hidden="true" />
						<span className="sr-only">{t("nav.menu")}</span>
					</button>
				</Drawer.Trigger>
				<BotMark src={bot?.avatarUrl} name={bot?.name ?? null} size={20} />
				<span className="font-display min-w-0 truncate text-[0.9375rem] leading-tight font-bold tracking-tight">
					{bot?.name ?? BUILT_IN_BOT_NAME}
				</span>
				<button
					type="button"
					onClick={onSearch}
					className="text-muted-foreground hover:text-foreground hover:bg-card/60 rounded-card ml-auto p-2 transition-colors duration-150"
				>
					<Search size={20} aria-hidden="true" />
					<span className="sr-only">{t("search.open")}</span>
				</button>
				{user !== null && (
					<Link to="/account" className="hover:bg-card/60 rounded-full p-1 transition-colors duration-150">
						<Avatar name={user.username} url={user.avatarUrl} size={28} seed={user.id} />
						<span className="sr-only">{t("nav.account")}</span>
					</Link>
				)}
			</header>

			<Drawer.Portal>
				<Drawer.Overlay className="bg-background/70 fixed inset-0 z-40 md:hidden" />
				<Drawer.Content
					id="mobile-nav"
					aria-describedby={undefined}
					className="fixed inset-y-0 left-0 z-50 flex overscroll-contain outline-none md:hidden"
				>
					<Drawer.Title className="sr-only">{t("nav.menu")}</Drawer.Title>
					<Sidebar
						user={user}
						bot={bot}
						guild={guild}
						guilds={guilds}
						isOwner={isOwner}
						mayGrant={mayGrant}
						expanded
						onNavigate={close}
						onSearch={onSearch}
					/>
					<Drawer.Close asChild>
						<button
							type="button"
							onClick={close}
							className="text-muted-foreground hover:text-foreground fixed top-4 right-4 p-2"
						>
							<X size={20} aria-hidden="true" />
							<span className="sr-only">{t("nav.closeMenu")}</span>
						</button>
					</Drawer.Close>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	);
}
