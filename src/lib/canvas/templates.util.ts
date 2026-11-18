import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadImage } from "@napi-rs/canvas";
import { type AttachmentBuilder } from "discord.js";
import {
	createCanvas,
	drawAvatarOrInitial,
	roundedRect,
	type SKRSContext2D,
	toAttachment,
} from "@lib/canvas/canvas.util";
import { DISPLAY, drawText } from "@lib/canvas/text.util";
import { formatNumber } from "@lib/format/format.util";

const TEMPLATE_ROOT = path.resolve(process.cwd(), "assets/obey-v7/AB_Produccion/produccion-v6");

interface RectSpec {
	rect: [number, number, number, number];
	fontSize?: number;
	align?: "left" | "right" | "center";
	cornerRadius?: number;
}

interface WelcomeLayout {
	width: number;
	height: number;
	avatar: RectSpec;
	username: RectSpec;
	serverName: RectSpec;
	message: RectSpec;
	memberCount: RectSpec;
}

interface MusicLayout {
	width: number;
	height: number;
	cover: RectSpec;
	title: RectSpec;
	artist: RectSpec;
	requester: RectSpec;
	source: RectSpec;
	queue: RectSpec;
}

interface ProfileLayout {
	width: number;
	height: number;
	avatar: RectSpec;
	username: RectSpec;
	handle: RectSpec;
	serverName: RectSpec;
	description: RectSpec;
}

function readJson<T>(filePath: string): T | null {
	if (!existsSync(filePath)) return null;
	try {
		return JSON.parse(readFileSync(filePath, "utf8")) as T;
	} catch {
		return null;
	}
}

function drawInRect(
	ctx: SKRSContext2D,
	text: string,
	spec: RectSpec,
	options: {
		weight?: 500 | 600 | 700;
		family?: typeof DISPLAY;
		colour?: string;
		align?: "left" | "right" | "center";
	} = {},
): void {
	const [x, y, width, height] = spec.rect;
	const align = options.align ?? spec.align ?? "left";
	const anchorX = align === "center" ? x + width / 2 : align === "right" ? x + width : x;
	const anchorY = y + height / 2;
	drawText(ctx, text, anchorX, anchorY, {
		size: spec.fontSize ?? Math.max(18, Math.floor(height * 0.65)),
		weight: options.weight ?? 700,
		...(options.family ? { family: options.family } : {}),
		colour: options.colour ?? "#ffffff",
		align,
		maxWidth: width,
		minSize: 14,
	});
}

/** Renders the welcome or farewell template when assets are present on disk. */
export async function renderWelcomeTemplate(data: {
	displayName: string;
	avatarUrl: string;
	serverName: string;
	memberCount: number;
	variant?: "welcome" | "farewell";
	message?: string;
}): Promise<AttachmentBuilder | null> {
	const variant = data.variant ?? "welcome";
	const dir = path.join(TEMPLATE_ROOT, "welcome-farewell/canvas", variant);
	const basePath = path.join(dir, `obey_${variant}_base.png`);
	const overlayPath = path.join(dir, `obey_${variant}_avatar_overlay.png`);
	const layoutPath = path.join(dir, `obey_${variant}_layout.json`);

	const layout = readJson<WelcomeLayout>(layoutPath);
	if (layout === null || !existsSync(basePath)) return null;

	const baseImage = await loadImage(readFileSync(basePath));
	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	const [ax, ay, aw] = layout.avatar.rect;
	await drawAvatarOrInitial(ctx, data.avatarUrl, ax, ay, aw, data.displayName, "#be123c");

	if (existsSync(overlayPath)) {
		const overlay = await loadImage(readFileSync(overlayPath));
		ctx.drawImage(overlay, 0, 0, layout.width, layout.height);
	}

	drawInRect(ctx, data.displayName, layout.username, { family: DISPLAY, weight: 700 });
	drawInRect(ctx, data.serverName, layout.serverName, { weight: 600, colour: "#f4d6dc" });
	if (data.message) drawInRect(ctx, data.message, layout.message, { weight: 500, colour: "#f4f4f5" });
	drawInRect(ctx, `#${formatNumber(data.memberCount)}`, layout.memberCount, { weight: 700 });

	return toAttachment(canvas, `${variant}.png`);
}

/** Renders the now-playing music card template when assets are present on disk. */
export async function renderMusicTemplate(data: {
	title: string;
	author: string;
	requester?: string;
	sourceName: string;
	queueTotal: number;
	artwork: Buffer | null;
}): Promise<Buffer | null> {
	const dir = path.join(TEMPLATE_ROOT, "music/canvas/now-playing");
	const basePath = path.join(dir, "obey_music_base.png");
	const layoutPath = path.join(dir, "obey_music_layout.json");

	const layout = readJson<MusicLayout>(layoutPath);
	if (layout === null || !existsSync(basePath)) return null;

	const baseImage = await loadImage(readFileSync(basePath));
	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	if (data.artwork !== null) {
		try {
			const art = await loadImage(data.artwork);
			const [cx, cy, cw, ch] = layout.cover.rect;
			ctx.save();
			roundedRect(ctx, cx, cy, cw, ch, layout.cover.cornerRadius ?? 22);
			ctx.clip();
			ctx.drawImage(art, cx, cy, cw, ch);
			ctx.restore();
		} catch {
			// Corrupt artwork falls back to the base template cover slot.
		}
	}

	drawInRect(ctx, data.title || "Untitled", layout.title, { family: DISPLAY, weight: 700 });
	drawInRect(ctx, data.author || "Unknown", layout.artist, { weight: 500, colour: "#e4e4e7" });
	drawInRect(ctx, data.requester ?? "Auto", layout.requester, { weight: 600, align: "center" });
	drawInRect(ctx, data.sourceName.toUpperCase(), layout.source, { weight: 700, align: "center" });
	drawInRect(ctx, `${String(data.queueTotal)}`, layout.queue, { weight: 700, align: "center" });

	return canvas.toBuffer("image/jpeg", 90);
}

/** Renders the user profile card template when assets are present on disk. */
export async function renderProfileTemplate(data: {
	username: string;
	handle: string;
	serverName: string;
	description: string;
	avatarUrl: string;
}): Promise<AttachmentBuilder | null> {
	const dir = path.join(TEMPLATE_ROOT, "profile/canvas/user-profile");
	const basePath = path.join(dir, "obey_profile_base.png");
	const overlayPath = path.join(dir, "obey_profile_avatar_overlay.png");
	const layoutPath = path.join(dir, "obey_profile_layout.json");

	const layout = readJson<ProfileLayout>(layoutPath);
	if (layout === null || !existsSync(basePath)) return null;

	const baseImage = await loadImage(readFileSync(basePath));
	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	const [ax, ay, aw] = layout.avatar.rect;
	await drawAvatarOrInitial(ctx, data.avatarUrl, ax, ay, aw, data.username, "#be123c");

	if (existsSync(overlayPath)) {
		const overlay = await loadImage(readFileSync(overlayPath));
		ctx.drawImage(overlay, 0, 0, layout.width, layout.height);
	}

	drawInRect(ctx, data.username, layout.username, { family: DISPLAY, weight: 700 });
	drawInRect(ctx, data.handle, layout.handle, { weight: 500, colour: "#f4d6dc" });
	drawInRect(ctx, data.serverName, layout.serverName, { weight: 500, colour: "#e4e4e7" });
	drawInRect(ctx, data.description, layout.description, { weight: 500, colour: "#f4f4f5" });

	return toAttachment(canvas, "profile.png");
}
