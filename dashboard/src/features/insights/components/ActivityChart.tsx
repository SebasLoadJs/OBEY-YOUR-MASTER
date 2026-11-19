import { type InsightDay } from "@testify/shared";
import { useTranslation } from "react-i18next";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { shortDate } from "@/lib/datetime";
import { formatNumber } from "@/lib/intl";

export function ActivityChart({ days }: { days: InsightDay[] }): React.JSX.Element {
	const { t } = useTranslation();
	const data = days.map((day) => ({
		...day,
		label: shortDate(day.day),
	}));

	return (
		<figure className="flex flex-col gap-2">
			<div className="h-36 w-full" aria-hidden="true">
				<ResponsiveContainer width="100%" height="100%">
					<AreaChart data={data} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
						<XAxis
							dataKey="label"
							tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
							tickLine={false}
							axisLine={false}
							minTickGap={24}
						/>
						<Tooltip
							contentStyle={{
								backgroundColor: "var(--color-popover)",
								borderColor: "var(--color-border)",
								borderRadius: "var(--radius-card)",
								fontSize: "12px",
								color: "var(--color-foreground)",
							}}
							formatter={(value) => [formatNumber(Number(value ?? 0)), t("insights.messages")]}
						/>
						<Area
							type="monotone"
							dataKey="messages"
							stroke="var(--color-primary)"
							fill="var(--color-primary)"
							fillOpacity={0.22}
							strokeWidth={2}
							isAnimationActive={false}
						/>
					</AreaChart>
				</ResponsiveContainer>
			</div>
			<figcaption className="sr-only">
				<table>
					<caption>{t("insights.perDay")}</caption>
					<thead>
						<tr>
							<th scope="col">{t("insights.day")}</th>
							<th scope="col">{t("insights.messages")}</th>
							<th scope="col">{t("insights.joined")}</th>
							<th scope="col">{t("insights.left")}</th>
						</tr>
					</thead>
					<tbody>
						{days.map((day) => (
							<tr key={day.day}>
								<th scope="row">{shortDate(day.day)}</th>
								<td>{day.messages}</td>
								<td>{day.joins}</td>
								<td>{day.leaves}</td>
							</tr>
						))}
					</tbody>
				</table>
			</figcaption>
		</figure>
	);
}
