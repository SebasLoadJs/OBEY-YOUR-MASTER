import { MUSIC_LIMITS } from "@testify/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";
import { ErrorState } from "@/app/ErrorState";
import {
	Refusal,
	RoleChecklist,
	SavingIndicator,
	savingStateOf,
	SettingRows,
	Toggle,
	Warning,
} from "@/components/form";
import { Disclosure, Skeleton, Summary } from "@/components/primitives";
import { useMe } from "@/features/auth/useMe";
import { useGuildOverview } from "@/features/guild-overview/useGuildOverview";
import { useRoles } from "@/features/levelling/useLevelling";
import { LivePlayerCard } from "@/features/music/LivePlayerCard";
import { accessOf, missingRoleIds } from "@/features/music/music.utils";
import { useMusic, useSaveMusic } from "@/features/music/useMusic";
import { usePageTitle } from "@/hooks/usePageTitle";

export function MusicPage(): React.JSX.Element {
	const { guildId = "" } = useParams();
	const me = useMe();

	if (!guildId) {
		if (me.isPending) return <Skeleton className="h-96 w-full" />;
		if (me.isError) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />;
		const guilds = me.data?.guilds ?? [];
		const firstGuild = guilds.find((g) => g.botInGuild) ?? guilds[0];
		if (firstGuild) return <Navigate to={`/music/${firstGuild.id}`} replace />;
		return <Navigate to="/guilds" replace />;
	}

	return <MusicGuildPage guildId={guildId} />;
}

function MusicGuildPage({ guildId }: { guildId: string }): React.JSX.Element {
	const { t } = useTranslation();

	const music = useMusic(guildId);
	const roles = useRoles(guildId);
	const overview = useGuildOverview(guildId);
	const save = useSaveMusic(guildId);
	const [source, setSource] = useState<"state" | "roles">("state");
	const [djMode, setDjMode] = useState(false);

	usePageTitle(t("music.title"), overview.data?.name);

	if (music.isError) return <ErrorState error={music.error} onRetry={() => void music.refetch()} />;
	if (music.isPending) return <Skeleton className="h-96 w-full" />;

	const settings = music.data;
	const access = accessOf(settings);
	const stale = missingRoleIds(settings, roles.data ?? []);
	const refusal = (from: typeof source): React.JSX.Element | null =>
		source === from ? <Refusal error={save.error} /> : null;

	const djSettings = (
		<Disclosure label={t("music.djRoles")} defaultOpen={djMode}>
			<div className="space-y-4">
				<div className="flex items-center justify-between gap-2">
					<Summary>
						{access === "off"
							? t("music.stateOff")
							: access === "everybody"
								? t("music.stateEverybody")
								: t("music.stateDjs", { count: settings.djRoleIds.length })}
					</Summary>
					<SavingIndicator state={savingStateOf(save.isPending, save.isSuccess)} />
				</div>

				<SettingRows>
					<Toggle
						label={t("music.enable")}
						checked={settings.enabled}
						disabled={save.isPending}
						onChange={(enabled) => {
							setSource("state");
							save.mutate({ enabled });
						}}
					/>
					<Toggle
						label="SponsorBlock (auto-skip sponsors & intros)"
						checked={settings.sponsorBlock}
						disabled={save.isPending}
						onChange={(sponsorBlock) => {
							setSource("state");
							save.mutate({ sponsorBlock });
						}}
					/>
					<Toggle
						label="Loudness normalizer"
						checked={settings.loudnessNormalizer}
						disabled={save.isPending}
						onChange={(loudnessNormalizer) => {
							setSource("state");
							save.mutate({ loudnessNormalizer });
						}}
					/>
					<Toggle
						label="Smooth track fading"
						checked={settings.fadingEnabled}
						disabled={save.isPending}
						onChange={(fadingEnabled) => {
							setSource("state");
							save.mutate({ fadingEnabled });
						}}
					/>
					{refusal("state")}
				</SettingRows>

				<SettingRows title={t("music.djRoles")} description={t("music.djBody")}>
					{roles.isError ? (
						<ErrorState as="h2" error={roles.error} onRetry={() => void roles.refetch()} />
					) : roles.isPending ? (
						<Skeleton className="h-64 w-full" />
					) : (
						<RoleChecklist
							roles={roles.data}
							value={settings.djRoleIds}
							label={t("music.djPick")}
							hint={t("music.djHint")}
							max={MUSIC_LIMITS.maxDjRoles}
							onChange={(djRoleIds) => {
								setSource("roles");
								save.mutate({ djRoleIds });
							}}
						/>
					)}

					{stale.length > 0 && <Warning>{t("music.staleRoles", { count: stale.length })}</Warning>}
					{refusal("roles")}
				</SettingRows>
			</div>
		</Disclosure>
	);

	return (
		<LivePlayerCard
			guildId={guildId}
			server={overview.data}
			isDjMode={djMode}
			onToggleDjMode={() => setDjMode((prev) => !prev)}
			djSettings={djSettings}
		/>
	);
}
