export function WaveformBars({
	playing = false,
	barCount = 5,
	className = "h-4",
}: {
	playing?: boolean;
	barCount?: number;
	className?: string;
}): React.JSX.Element {
	const bars = Array.from({ length: barCount }, (_, i) => i);
	return (
		<div className={`flex items-end gap-1 ${className}`} aria-hidden="true">
			{bars.map((idx) => {
				const heightClass = !playing
					? "h-1.5 opacity-40"
					: idx % 3 === 0
						? "h-full animate-[pulse_0.75s_ease-in-out_infinite]"
						: idx % 2 === 0
							? "h-3/4 animate-[pulse_0.5s_ease-in-out_infinite_0.15s]"
							: "h-1/2 animate-[pulse_0.9s_ease-in-out_infinite_0.3s]";
				return (
					<span
						key={idx}
						className={`w-1 rounded-full bg-rose-500 transition-all duration-300 ${heightClass}`}
					/>
				);
			})}
		</div>
	);
}
