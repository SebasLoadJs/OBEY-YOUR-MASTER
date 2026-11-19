import { type ManageableGuild } from "@testify/shared";
import { Command } from "cmdk";
import { Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Avatar, Badge } from "@/components/primitives";
import { type NavAudience } from "@/config/navigation";
import { useCommands } from "@/features/commands/useCommands";
import { useChannels } from "@/features/levelling/useLevelling";
import { type SearchEntry, type SearchKind, searchEntries, searchFor } from "@/features/search/quickSearch.utils";
import { useFeaturesOff } from "@/features/site/useFeaturesOff";
import { type TranslationKey } from "@/i18n";

const KIND_LABEL: Record<SearchKind, TranslationKey> = {
	screen: "search.kindScreen",
	command: "search.kindCommand",
	server: "search.kindServer",
	channel: "search.kindChannel",
};

export function QuickSearch({
	guild,
	guilds,
	isOwner,
	mayGrant = false,
	onClose,
}: NavAudience & {
	guilds: readonly ManageableGuild[];
	onClose: () => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const commands = useCommands();
	const featuresOff = useFeaturesOff();
	const channels = useChannels(guild?.id ?? null);
	const inputRef = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState("");

	const entries = searchEntries({
		t,
		guild,
		guilds,
		isOwner,
		mayGrant,
		featuresOff,
		commands: commands.data?.commands ?? [],
		channels: channels.data ?? [],
	});
	const results = searchFor(entries, query);

	useEffect(() => {
		const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		inputRef.current?.focus();

		// The page behind would otherwise scroll under a wheel meant for the results.
		const scrolling = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		return () => {
			document.body.style.overflow = scrolling;
			opener?.focus();
		};
	}, []);

	useLayoutEffect(() => {
		const input = inputRef.current;
		if (input === null) return;
		const selected = document.querySelector<HTMLElement>('[cmdk-item=""][aria-selected="true"]');
		if (selected?.id) {
			input.setAttribute("aria-activedescendant", selected.id);
		} else {
			input.removeAttribute("aria-activedescendant");
		}
	});

	function openEntry(entry: SearchEntry): void {
		onClose();
		void navigate(entry.to);
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
		if (event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			onClose();
		} else if (event.key === "Tab") {
			event.preventDefault();
		}
	}

	return (
		<div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
			{/* Not a control: Escape already closes it, and a second way in the tab order is only noise. */}
			<div aria-hidden="true" onClick={onClose} className="bg-background/70 motion-fade absolute inset-0" />

			<div
				role="dialog"
				aria-modal="true"
				aria-label={t("search.title")}
				className="bg-popover border-border rounded-card motion-fade relative flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden border shadow-lg"
			>
				<Command
					label={t("search.label")}
					shouldFilter={false}
					loop
					onKeyDown={onKeyDown}
					className="flex min-h-0 flex-1 flex-col"
				>
					<div className="border-border focus-within:border-ring flex items-center gap-3 border-b px-4 transition-colors duration-150">
						<Search size={18} aria-hidden="true" className="text-muted-foreground shrink-0" />
						<Command.Input
							ref={inputRef}
							aria-label={t("search.label")}
							autoComplete="off"
							spellCheck={false}
							value={query}
							placeholder={t("search.placeholder")}
							onValueChange={setQuery}
							className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent py-3.5 text-[0.9375rem] outline-none"
						/>
						<kbd className="text-muted-foreground border-border rounded-chip shrink-0 border px-1.5 py-0.5 font-mono text-[0.6875rem]">
							Esc
						</kbd>
					</div>

					<Command.List aria-label={t("search.results")} className="overflow-y-auto p-2">
						{results.length === 0 && (
							<Command.Empty className="text-muted-foreground px-4 pb-5 pt-3 text-sm">
								{t("search.nothing", { query: query.trim() })}
							</Command.Empty>
						)}
						{results.map((entry) => (
							<Command.Item
								key={entry.id}
								value={entry.id}
								onSelect={() => {
									openEntry(entry);
								}}
								className="rounded-field text-muted-foreground data-[selected=true]:bg-muted data-[selected=true]:text-foreground flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm outline-none"
							>
								<ResultIcon entry={entry} />
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="text-foreground truncate font-medium">{entry.label}</span>
									{entry.detail !== "" && <span className="truncate text-[0.8125rem]">{entry.detail}</span>}
								</span>
								<Badge>{t(KIND_LABEL[entry.kind])}</Badge>
							</Command.Item>
						))}
					</Command.List>
				</Command>

				<p role="status" className="sr-only">
					{t("search.count", { count: results.length })}
				</p>
			</div>
		</div>
	);
}

function ResultIcon({ entry }: { entry: SearchEntry }): React.JSX.Element {
	if (entry.guild !== undefined) {
		return <Avatar name={entry.guild.name} url={entry.guild.iconUrl} size={20} seed={entry.guild.id} />;
	}

	const Icon = entry.icon ?? Search;
	return <Icon size={18} aria-hidden="true" className="shrink-0" />;
}
