import { type Image, loadImage } from "@napi-rs/canvas";
import { createCanvas, fetchPicture, roundedRect, type SKRSContext2D } from "@lib/canvas/canvas.util";
import { renderMusicTemplate } from "@lib/canvas/templates.util";
import { DISPLAY, drawText, measureText, type TextStyle, wrapLines } from "@lib/canvas/text.util";
import { coverRect } from "@lib/canvas/welcomeCard.util";
import { formatClock } from "@lib/format/format.util";
import { MUSIC_SOURCE_NAMES } from "@lib/music/music.constants";
import { type MusicSource } from "@lib/music/music.types";

export interface MusicCardTrack {
	url?: string;
	title: string;
	author: string | null;
	durationMs: number | null;
	thumbnail?: string | null;
	source: MusicSource;
	requestedBy?: string;
}

/** The now-playing card: the track's artwork, blurred behind itself, with its title and artist beside it. */

const WIDTH = 1000;
const HEIGHT = 300;
const ART = 236;
const PAD = 32;
const TEXT_X = PAD + ART + 36;
const TEXT_WIDTH = WIDTH - TEXT_X - PAD;
const TITLE_Y = PAD + 92;
const TITLE_LEADING = 52;
const PALETTE = {
	from: "#2b2d6e",
	to: "#16161d",
	accent: "#5865f2",
	text: "#ffffff",
	muted: "#d0d3db",
	faint: "#a6a9b3",
	shade: "rgba(8, 8, 14, 0.6)",
	shadeDeep: "rgba(8, 8, 14, 0.85)",
	shadow: "rgba(0, 0, 0, 0.55)",
} as const;
const TYPE = {
	eyebrow: { size: 19, weight: 700, colour: PALETTE.faint },
	title: { size: 44, weight: 700, family: DISPLAY, colour: PALETTE.text },
	author: { size: 28, colour: PALETTE.muted },
	length: { size: 22, weight: 700, colour: PALETTE.text },
} satisfies Record<string, TextStyle>;

/** Long enough for a slow CDN, short enough that a panel is never held up waiting for a picture. */
const ARTWORK_TIMEOUT_MS = 4_000;

export const MUSIC_CARD_NAME = "now-playing.jpg";

interface MusicCardText {
	eyebrow: string;
	title: string;
	author: string;
	length: string;
}

export function musicCardText(track: MusicCardTrack): MusicCardText {
	const source = MUSIC_SOURCE_NAMES[track.source];
	const author = track.author?.trim() ?? "";

	return {
		eyebrow: `NOW PLAYING · ${source.toUpperCase()}`,
		title: track.title.trim() === "" ? "Untitled" : track.title.trim(),
		author: author === "" ? `From ${source}` : author,
		length: track.durationMs === null ? "LIVE" : formatClock(track.durationMs),
	};
}

/** The artwork's bytes, or null; a picture is never worth failing the panel over. */
export async function fetchArtwork(url: string | null): Promise<Buffer | null> {
	return url === null ? null : fetchPicture(url, ARTWORK_TIMEOUT_MS);
}

async function decode(bytes: Buffer | null): Promise<Image | null> {
	if (bytes === null) return null;

	try {
		return await loadImage(bytes);
	} catch {
		return null;
	}
}

function paintBackdrop(ctx: SKRSContext2D, art: Image | null): void {
	if (art === null) {
		const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
		gradient.addColorStop(0, PALETTE.from);
		gradient.addColorStop(1, PALETTE.to);
		ctx.fillStyle = gradient;
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		return;
	}

	// Drawn larger than the card, so the blur's soft edge falls outside it.
	const rect = coverRect(art, { width: WIDTH + 120, height: HEIGHT + 120 });
	ctx.filter = "blur(36px)";
	ctx.drawImage(art, rect.x - 60, rect.y - 60, rect.width, rect.height);
	ctx.filter = "none";

	const shade = ctx.createLinearGradient(0, 0, WIDTH, 0);
	shade.addColorStop(0, PALETTE.shade);
	shade.addColorStop(1, PALETTE.shadeDeep);
	ctx.fillStyle = shade;
	ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function paintArtwork(ctx: SKRSContext2D, art: Image | null): void {
	ctx.save();
	ctx.shadowColor = PALETTE.shadow;
	ctx.shadowBlur = 32;
	ctx.shadowOffsetY = 10;
	roundedRect(ctx, PAD, PAD, ART, ART, 20);
	ctx.fillStyle = PALETTE.to;
	ctx.fill();
	ctx.restore();

	ctx.save();
	roundedRect(ctx, PAD, PAD, ART, ART, 20);
	ctx.clip();

	if (art === null) {
		const gradient = ctx.createLinearGradient(PAD, PAD, PAD + ART, PAD + ART);
		gradient.addColorStop(0, PALETTE.accent);
		gradient.addColorStop(1, PALETTE.from);
		ctx.fillStyle = gradient;
		ctx.fillRect(PAD, PAD, ART, ART);

		drawText(ctx, "♪", PAD + ART / 2, PAD + ART / 2 + 6, {
			size: 120,
			weight: 700,
			colour: PALETTE.text,
			align: "center",
		});
	} else {
		// A video thumbnail is 16:9, so the square is taken from its middle rather than squashed into it.
		const rect = coverRect(art, { width: ART, height: ART });
		ctx.drawImage(art, PAD + rect.x, PAD + rect.y, rect.width, rect.height);
	}

	ctx.restore();
}

function paintText(ctx: SKRSContext2D, copy: MusicCardText): void {
	drawText(ctx, copy.eyebrow, TEXT_X, PAD + 27, { ...TYPE.eyebrow, maxWidth: TEXT_WIDTH });

	const titleLines = wrapLines(ctx, copy.title, TYPE.title, TEXT_WIDTH, 2);
	titleLines.forEach((line, index) => drawText(ctx, line, TEXT_X, TITLE_Y - 15 + index * TITLE_LEADING, TYPE.title));

	const authorY = TITLE_Y + (Math.max(titleLines.length, 1) - 1) * TITLE_LEADING + 30;
	drawText(ctx, copy.author, TEXT_X, authorY, { ...TYPE.author, maxWidth: TEXT_WIDTH });

	// The length sits on the artwork's baseline, where a progress bar would be on a player.
	const pill = measureText(ctx, copy.length, TYPE.length) + 36;
	const pillY = PAD + ART - 40;
	roundedRect(ctx, TEXT_X, pillY, pill, 40, 20);
	ctx.fillStyle = PALETTE.accent;
	ctx.fill();
	drawText(ctx, copy.length, TEXT_X + 18, pillY + 20, TYPE.length);
}

/** A JPEG, because the blurred artwork behind the text is a photograph and a PNG of it runs to megabytes. */
export async function renderMusicCard(
	track: MusicCardTrack,
	artwork: Buffer | null,
	queueTotal = 0,
	requesterName?: string,
): Promise<Buffer> {
	const templated = await renderMusicTemplate({
		title: track.title.trim() === "" ? "Untitled" : track.title.trim(),
		author: track.author?.trim() ?? "",
		requester: requesterName ?? (track.requestedBy ? `@${track.requestedBy}` : "OBEY"),
		sourceName: track.source,
		queueTotal,
		artwork,
	}).catch(() => null);
	if (templated !== null) return templated;

	const canvas = createCanvas(WIDTH, HEIGHT);
	const ctx = canvas.getContext("2d");
	const art = await decode(artwork);

	paintBackdrop(ctx, art);
	paintArtwork(ctx, art);
	paintText(ctx, musicCardText(track));

	return canvas.toBuffer("image/jpeg", 88);
}
