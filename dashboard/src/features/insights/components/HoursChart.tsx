import { busiestHour } from "@testify/shared";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { hourLabel } from "@/features/insights/insights.utils";
import { formatNumber } from "@/lib/intl";

export function HoursChart({ hours }: { hours: number[] }): React.JSX.Element {
	const { t } = useTranslation();
	const busiest = busiestHour(hours);
	const data = hours.map((count, hour) => ({
		hour,
		label: hourLabel(hour),
		count,
		isBusiest: hour === busiest,
	}));

	return (
		<figure className="flex flex-col gap-3">
			<p className="text-sm">
				{busiest === null ? t("insights.noBusiestHour") : t("insights.busiestHour", { hour: hourLabel(busiest) })}
			</p>
			<div className="h-24 w-full" aria-hidden="true">
				<ResponsiveContainer width="100%" height="100%">
					<BarChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
						<XAxis
							dataKey="label"
							tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
							tickLine={false}
							axisLine={false}
							interval={5}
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
						<Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
							{data.map((entry) => (
								<Cell
									key={entry.hour}
									fill="var(--color-primary)"
									fillOpacity={entry.isBusiest ? 0.85 : 0.3}
								/>
							))}
						</Bar>
					</BarChart>
				</ResponsiveContainer>
			</div>
			<figcaption className="sr-only">
				<table>
					<caption>{t("insights.perHour")}</caption>
					<tbody>
						{hours.map((count, hour) => (
							<tr key={hour}>
								<th scope="row">{hourLabel(hour)}</th>
								<td>{count}</td>
							</tr>
						))}
					</tbody>
				</table>
			</figcaption>
		</figure>
	);
}
