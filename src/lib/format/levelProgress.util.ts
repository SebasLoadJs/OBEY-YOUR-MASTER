import { LEVELLING } from "@config/constants";

export interface LevelProgress {
	level: number;
	xp: number;
	progress: number;
	/** XP the current level costs, from its floor to the next one. */
	needed: number;
	/** 0 to 1, for drawing a bar. */
	fraction: number;
}

export function progressOf(xp: number, level: number): LevelProgress {
	const floor = LEVELLING.xpForLevel(level);
	const ceiling = LEVELLING.xpForLevel(level + 1);
	const needed = Math.max(1, ceiling - floor);
	const progress = Math.max(0, Math.min(needed, xp - floor));

	return { level, xp, progress, needed, fraction: progress / needed };
}
