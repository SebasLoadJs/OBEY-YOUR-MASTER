import { type AuditCategory, type ChannelSummary } from "@testify/shared";
import { useTranslation } from "react-i18next";
import { Field, postableChannels, SELECT } from "@/components/form";
import { seenChannels } from "@/lib/channels";

export function CategoryRoutePicker({
	category,
	channels,
	value,
	onChange,
}: {
	category: AuditCategory;
	channels: ChannelSummary[];
	value: string | null | undefined;
	onChange: (channelId: string | null | undefined) => void;
}): React.JSX.Element {
	const { t } = useTranslation();
	const labels = {
		server: t("auditLog.routeServer"),
		members: t("auditLog.routeMembers"),
		moderation: t("auditLog.routeModeration"),
		messages: t("auditLog.routeMessages"),
		voice: t("auditLog.routeVoice"),
	} satisfies Record<AuditCategory, string>;
	const offered = seenChannels(postableChannels(channels));
	const missing = typeof value === "string" && !offered.some((channel) => channel.id === value);

	return (
		<Field label={labels[category]}>
			<select
				className={SELECT}
				value={value ?? (value === null ? "__off__" : "__default__")}
				onChange={(event) => {
					const next = event.target.value;
					onChange(next === "__default__" ? undefined : next === "__off__" ? null : next);
				}}
			>
				<option value="__default__">{t("auditLog.routeDefault")}</option>
				<option value="__off__">{t("auditLog.routeOff")}</option>
				{missing && <option value={value}>{t("common.channelGone")}</option>}
				{offered.map((channel) => (
					<option key={channel.id} value={channel.id} disabled={!channel.canSend}>
						#{channel.name}
						{channel.canSend ? "" : t("common.cannotPostHere")}
					</option>
				))}
			</select>
		</Field>
	);
}
