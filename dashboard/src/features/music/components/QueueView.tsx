import {
	closestCenter,
	DndContext,
	type DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type MusicPlayerSnapshot } from "@testify/shared";
import { ArrowDown, ArrowUp, GripVertical, ListMusic, Play, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, Card } from "@/components/primitives";
import { PlatformIcon } from "@/features/music/components/PlatformIcons";

function formatMs(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}

function SortableQueueRow({
	id,
	track,
	position,
	total,
	onMove,
	onJump,
	onRemove,
	removeLabel,
}: {
	id: string;
	track: MusicPlayerSnapshot["queue"][number];
	position: number;
	total: number;
	onMove: (from: number, to: number) => void;
	onJump: (position: number) => void;
	onRemove: (position: number) => void;
	removeLabel: string;
}): React.JSX.Element {
	const { t } = useTranslation();
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

	const style = {
		transform: CSS.Transform.toString(transform),
		transition,
	};

	const canMoveUp = position > 1;
	const canMoveDown = position < total;

	return (
		<div
			ref={setNodeRef}
			style={style}
			className={`group flex items-center justify-between gap-3 rounded-card border border-white/5 bg-zinc-900/60 p-2.5 transition-colors hover:border-white/15 hover:bg-zinc-800/80 ${
				isDragging ? "z-20 border-rose-500/40 bg-zinc-800 shadow-2xl" : ""
			}`}
		>
			<div className="flex min-w-0 flex-1 items-center gap-3">
				<button
					type="button"
					{...attributes}
					{...listeners}
					title={t("studio.queue.dragToReorder")}
					aria-label={t("studio.queue.dragToReorder")}
					className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded-chip text-zinc-600 hover:text-zinc-300 active:cursor-grabbing"
				>
					<GripVertical className="h-4 w-4" />
				</button>

				<span className="flex h-6 w-6 shrink-0 items-center justify-center font-mono text-xs font-semibold text-zinc-500 group-hover:text-zinc-300">
					#{position}
				</span>

				{track.artworkUrl ? (
					<img
						src={track.artworkUrl}
						alt={track.title}
						className="h-10 w-10 shrink-0 rounded-tile object-cover shadow"
						loading="lazy"
					/>
				) : (
					<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile bg-zinc-800 text-zinc-500">
						<PlatformIcon source={track.sourceName} className="h-5 w-5" />
					</div>
				)}

				<div className="min-w-0 flex-1">
					<h4 className="truncate text-sm font-medium text-white group-hover:text-rose-200">{track.title}</h4>
					<div className="flex items-center gap-2 text-xs text-zinc-400">
						<span className="truncate">{track.author}</span>
						<span>·</span>
						<span className="font-mono text-[11px] text-zinc-500">{formatMs(track.length)}</span>
						{track.requester && (
							<span className="rounded-chip bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
								{t("studio.queue.by", { name: track.requester })}
							</span>
						)}
					</div>
				</div>
			</div>

			<div className="flex shrink-0 items-center gap-1">
				{canMoveUp && (
					<button
						type="button"
						onClick={() => onMove(position, position - 1)}
						title={t("studio.queue.moveUp")}
						className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
					>
						<ArrowUp className="h-3.5 w-3.5" />
					</button>
				)}

				{canMoveDown && (
					<button
						type="button"
						onClick={() => onMove(position, position + 1)}
						title={t("studio.queue.moveDown")}
						className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-400 hover:bg-white/10 hover:text-white"
					>
						<ArrowDown className="h-3.5 w-3.5" />
					</button>
				)}

				<button
					type="button"
					onClick={() => onJump(position)}
					title={t("studio.queue.jumpTo")}
					className="flex h-8 items-center gap-1 rounded-chip border border-white/10 bg-white/5 px-2 text-xs font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
				>
					<Play className="h-3 w-3 fill-current" />
					<span className="hidden sm:inline">{t("studio.queue.jump")}</span>
				</button>

				<button
					type="button"
					onClick={() => onRemove(position)}
					title={removeLabel}
					className="flex h-8 w-8 items-center justify-center rounded-chip text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
				>
					<X className="h-4 w-4" />
				</button>
			</div>
		</div>
	);
}

export function QueueView({
	queue,
	onRemove,
	onJump,
	onMove,
	onClear,
	onExplore,
}: {
	queue: MusicPlayerSnapshot["queue"];
	queueTotal?: number;
	onRemove: (position: number) => void;
	onJump: (position: number) => void;
	onMove: (from: number, to: number) => void;
	onClear: () => void;
	onExplore?: () => void;
}): React.JSX.Element {
	const { t } = useTranslation();

	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	const totalDurationMs = queue.reduce((acc, item) => acc + (item.length || 0), 0);
	const itemIds = queue.map((track, idx) => `${track.uri ?? track.title}::${String(idx)}`);

	const handleDragEnd = (event: DragEndEvent) => {
		const { active, over } = event;
		if (!over || active.id === over.id) return;
		const oldIndex = itemIds.indexOf(String(active.id));
		const newIndex = itemIds.indexOf(String(over.id));
		if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
			onMove(oldIndex + 1, newIndex + 1);
		}
	};

	if (queue.length === 0) {
		return (
			<Card className="flex flex-col items-center justify-center py-16 text-center">
				<ListMusic className="mb-3 h-10 w-10 text-zinc-600" />
				<h4 className="text-base font-semibold text-white">{t("music.live.emptyQueue")}</h4>
				<p className="mt-1 max-w-sm text-xs text-zinc-500">{t("studio.queue.emptyBody")}</p>
				{onExplore && (
					<button
						type="button"
						onClick={onExplore}
						className="mt-4 rounded-tile bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
					>
						{t("studio.queue.explore")}
					</button>
				)}
			</Card>
		);
	}

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
				<div className="flex items-center gap-2">
					<span className="font-semibold text-white">{t("studio.queue.upNext")}</span>
					<Badge tone="muted">{t("studio.queue.tracks", { count: queue.length })}</Badge>
					{totalDurationMs > 0 && <span className="font-mono text-zinc-500">· {formatMs(totalDurationMs)}</span>}
				</div>

				<button
					type="button"
					onClick={onClear}
					className="flex items-center gap-2 rounded-chip border border-rose-500/20 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
				>
					<Trash2 className="h-3.5 w-3.5" />
					<span>{t("studio.queue.clear")}</span>
				</button>
			</div>

			<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
				<SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
					<div className="grid gap-2">
						{queue.map((track, idx) => (
							<SortableQueueRow
								key={itemIds[idx]}
								id={itemIds[idx] ?? String(idx)}
								track={track}
								position={idx + 1}
								total={queue.length}
								onMove={onMove}
								onJump={onJump}
								onRemove={onRemove}
								removeLabel={t("music.live.remove")}
							/>
						))}
					</div>
				</SortableContext>
			</DndContext>
		</div>
	);
}
