import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type Image, loadImage } from "@napi-rs/canvas";
import { type AttachmentBuilder } from "discord.js";
import { createCanvas, fetchPicture, roundedRect, type SKRSContext2D, toAttachment } from "@lib/canvas/canvas.util";
import { DISPLAY, drawText, SANS } from "@lib/canvas/text.util";

function sanitizeText(value: string, fallback = "—"): string {
	const cleaned = [...value.normalize("NFC")]
		.map((ch) => {
			const code = ch.charCodeAt(0);
			return code < 32 || code === 127 ? " " : ch;
		})
		.join("")
		.trim();
	return cleaned || fallback;
}

function resolveTemplateRoot(): string {
	const root = path.resolve(process.cwd(), "assets/obey-v7/AB_Produccion");
	try {
		for (const entry of readdirSync(root, { withFileTypes: true })) {
			if (!entry.isDirectory()) continue;
			const candidate = path.join(root, entry.name);
			if (existsSync(path.join(candidate, "music/canvas/now-playing"))) return candidate;
		}
	} catch {
		// Fall back to root if directory listing fails.
	}
	return root;
}

const TEMPLATE_ROOT = resolveTemplateRoot();
const BADGES_ROOT = path.join(TEMPLATE_ROOT, "profile/badges/static");

const VALID_BADGES = new Set(["crown", "diamond", "flame", "gaming", "music", "star"]);
const graphemes = new Intl.Segmenter("es", { granularity: "grapheme" });

interface RectSpec {
	rect: [number, number, number, number];
	fontSize?: number;
	align?: "left" | "right" | "center";
	cornerRadius?: number;
}

interface WelcomeLayout {
	width: number;
	height: number;
	avatar: RectSpec & { foregroundOverlay?: string };
	username: RectSpec;
	serverName: RectSpec;
	message: RectSpec;
	memberCount: RectSpec;
	accountCreatedAt?: RectSpec;
	accountAge?: RectSpec;
	joinedAt?: RectSpec;
	membershipDuration?: RectSpec;
	leftAt?: RectSpec;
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
	avatar: RectSpec & { foregroundOverlay?: string };
	username: RectSpec;
	handle: RectSpec;
	serverName: RectSpec;
	description: RectSpec;
	activity?: RectSpec;
	accountCreatedAt?: RectSpec;
	joinedAt?: RectSpec;
	level?: RectSpec;
	xp?: RectSpec;
	xpProgress?: RectSpec;
	ranking?: RectSpec;
	cash?: RectSpec;
	bank?: RectSpec;
	reputation?: RectSpec;
	songsPlayed?: RectSpec;
	listeningTime?: RectSpec;
	badges?: { slots: [number, number, number, number][]; maxVisible?: number };
}

const jsonCache = new Map<string, unknown>();
const imageCache = new Map<string, Image>();

function readJson<T>(filePath: string): T | null {
	if (!existsSync(filePath)) return null;
	const hit = jsonCache.get(filePath);
	if (hit !== undefined) return hit as T;
	try {
		const parsed = JSON.parse(readFileSync(filePath, "utf8")) as T;
		jsonCache.set(filePath, parsed);
		return parsed;
	} catch {
		return null;
	}
}

async function loadLocalImage(filePath: string): Promise<Image | null> {
	if (!existsSync(filePath)) return null;
	const hit = imageCache.get(filePath);
	if (hit !== undefined) return hit;
	try {
		const img = await loadImage(readFileSync(filePath));
		imageCache.set(filePath, img);
		return img;
	} catch {
		return null;
	}
}

async function decodeRasterBuffer(bytes: Buffer | null): Promise<Image | null> {
	if (bytes === null) return null;
	try {
		return await loadImage(bytes);
	} catch {
		return null;
	}
}

function formatDateEs(value: number | string | undefined): string {
	if (typeof value === "string") return value.trim() || "—";
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "—";
	const date = new Date(value);
	const dd = String(date.getUTCDate()).padStart(2, "0");
	const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
	return `${dd}/${mm}/${String(date.getUTCFullYear())}`;
}

function formatDurationEs(durationMs: number | undefined): string {
	const ms = Math.max(0, Number(durationMs ?? 0));
	if (!Number.isFinite(ms) || ms <= 0) return "—";
	const totalMinutes = Math.floor(ms / 60_000);
	const totalHours = Math.floor(totalMinutes / 60);
	const totalDays = Math.floor(totalHours / 24);
	if (totalDays >= 365) {
		const years = Math.floor(totalDays / 365);
		const months = Math.floor((totalDays % 365) / 30);
		return months > 0 ? `${String(years)}a ${String(months)}m` : `${String(years)}a`;
	}
	if (totalDays >= 30) {
		const months = Math.floor(totalDays / 30);
		const days = totalDays % 30;
		return days > 0 ? `${String(months)}m ${String(days)}d` : `${String(months)}m`;
	}
	if (totalDays >= 1) return `${String(totalDays)}d`;
	if (totalHours >= 1) return `${String(totalHours)}h`;
	return `${String(Math.max(1, totalMinutes))}min`;
}

function formatNumberEs(value: number): string {
	return Number.isFinite(value) ? value.toLocaleString("es-ES") : "0";
}

function fitAndDrawText(
	ctx: SKRSContext2D,
	spec: RectSpec,
	rawText: string,
	options: {
		maxSize?: number;
		minSize?: number;
		align?: "left" | "right" | "center";
		colour?: string;
		weight?: string;
		family?: typeof SANS | typeof DISPLAY;
		outline?: { colour: string; width: number };
	} = {},
): void {
	const [x, y, width, height] = spec.rect;
	const parts: string[] = [];
	let count = 0;
	let clipped = false;
	const clean = sanitizeText(rawText, "—");
	for (const seg of graphemes.segment(clean)) {
		if (count + seg.segment.length > 512) {
			clipped = true;
			break;
		}
		parts.push(seg.segment);
		count += seg.segment.length;
	}

	const label = parts.join("") + (clipped ? "…" : "");
	const maxSize = options.maxSize ?? spec.fontSize ?? Math.max(18, Math.floor(height * 0.85));
	const minSize = options.minSize ?? 14;
	const size = Math.min(maxSize, Math.max(minSize, Math.floor(height * 0.88) || maxSize));
	const weight: 500 | 600 | 700 = options.weight === "500" ? 500 : options.weight === "600" ? 600 : 700;
	const align = options.align ?? spec.align ?? "left";
	const drawX = align === "center" ? x + width / 2 : align === "right" ? x + width : x;
	drawText(ctx, label, drawX, y + height / 2, {
		size,
		minSize,
		maxWidth: width,
		colour: options.colour ?? "#F6F0FF",
		weight,
		align,
		family: options.family ?? SANS,
		...(options.outline !== undefined ? { outline: options.outline } : {}),
	});
}

function drawCircularAvatar(
	ctx: SKRSContext2D,
	rect: [number, number, number, number],
	avatarImg: Image | null,
	fallbackLabel: string,
): void {
	const [x, y, width, height] = rect;
	const cx = x + width / 2;
	const cy = y + height / 2;
	const radius = Math.min(width, height) / 2;

	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.closePath();
	ctx.clip();

	if (avatarImg !== null && avatarImg.width > 0 && avatarImg.height > 0) {
		const crop = Math.min(avatarImg.width, avatarImg.height);
		const sx = (avatarImg.width - crop) / 2;
		const sy = (avatarImg.height - crop) / 2;
		ctx.drawImage(avatarImg, sx, sy, crop, crop, x, y, width, height);
	} else {
		const grad = ctx.createLinearGradient(x, y, x + width, y + height);
		grad.addColorStop(0, "#271D47");
		grad.addColorStop(1, "#151029");
		ctx.fillStyle = grad;
		ctx.fillRect(x, y, width, height);

		const initial = sanitizeText(fallbackLabel, "O").slice(0, 1).toUpperCase();
		drawText(ctx, initial, cx, cy, {
			size: Math.round(radius * 0.85),
			colour: "#F6D47A",
			weight: 700,
			align: "center",
			family: SANS,
		});
	}
	ctx.restore();
}

function sourceDisplayName(raw: string): string {
	const normalized = raw.trim().toLowerCase();
	if (normalized.includes("youtubemusic") || normalized === "ytmusic") return "YouTube Music";
	if (normalized.includes("youtube")) return "YouTube";
	if (normalized.includes("spotify")) return "Spotify";
	if (normalized.includes("deezer")) return "Deezer";
	if (normalized.includes("soundcloud")) return "SoundCloud";
	if (normalized.includes("apple")) return "Apple Music";
	return raw.trim() ? raw.trim().toUpperCase() : "OBEY";
}

/** Renders the welcome or farewell template when assets are present on disk. */
export async function renderWelcomeTemplate(data: {
	displayName: string;
	avatarUrl: string;
	serverName: string;
	memberCount: number;
	variant?: "welcome" | "farewell";
	message?: string;
	accountCreatedAt?: number | string;
	accountAge?: string;
	joinedAt?: number | string;
	leftAt?: number | string;
	membershipDuration?: string;
}): Promise<AttachmentBuilder | null> {
	const isFarewell = data.variant === "farewell";
	const dir = path.join(
		TEMPLATE_ROOT,
		isFarewell ? "welcome-farewell/canvas/farewell" : "welcome-farewell/canvas/welcome",
	);
	const basePath = path.join(dir, isFarewell ? "obey_farewell_base.png" : "obey_welcome_base.png");
	const layoutPath = path.join(dir, isFarewell ? "obey_farewell_layout.json" : "obey_welcome_layout.json");
	const layout = readJson<WelcomeLayout>(layoutPath);
	const baseImage = await loadLocalImage(basePath);
	if (layout === null || baseImage === null) return null;

	const overlayName =
		layout.avatar.foregroundOverlay ??
		(isFarewell ? "obey_farewell_avatar_overlay.png" : "obey_welcome_avatar_overlay.png");
	const [overlayImg, avatarBytes] = await Promise.all([
		loadLocalImage(path.join(dir, overlayName)),
		fetchPicture(data.avatarUrl, 2_500),
	]);
	const avatarImg = await decodeRasterBuffer(avatarBytes);

	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	drawCircularAvatar(ctx, layout.avatar.rect, avatarImg, data.displayName);
	if (overlayImg !== null) {
		ctx.drawImage(overlayImg, 0, 0, layout.width, layout.height);
	}

	fitAndDrawText(ctx, layout.username, data.displayName, {
		maxSize: layout.username.fontSize ?? 64,
		minSize: 28,
		colour: "#FAF6FF",
		weight: "700",
	});
	fitAndDrawText(ctx, layout.serverName, data.serverName, {
		maxSize: layout.serverName.fontSize ?? 36,
		minSize: 18,
		colour: "#EAE0FF",
		weight: "600",
	});
	fitAndDrawText(
		ctx,
		layout.message,
		data.message ?? (isFarewell ? "Esperamos volver a verte pronto" : `¡Bienvenido a ${data.serverName}!`),
		{
			maxSize: layout.message.fontSize ?? 25,
			minSize: 15,
			colour: "#D7CCE8",
			weight: "500",
		},
	);
	fitAndDrawText(ctx, layout.memberCount, `#${formatNumberEs(data.memberCount)}`, {
		maxSize: layout.memberCount.fontSize ?? 38,
		minSize: 20,
		colour: "#F6F0FF",
		weight: "700",
	});

	if (isFarewell) {
		const joinedMs = typeof data.joinedAt === "number" ? data.joinedAt : undefined;
		const leftMs = typeof data.leftAt === "number" ? data.leftAt : Date.now();
		const durationText =
			data.membershipDuration ?? (joinedMs !== undefined ? formatDurationEs(leftMs - joinedMs) : "—");
		if (layout.membershipDuration !== undefined) {
			fitAndDrawText(ctx, layout.membershipDuration, durationText, {
				maxSize: layout.membershipDuration.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
		if (layout.joinedAt !== undefined) {
			fitAndDrawText(ctx, layout.joinedAt, formatDateEs(data.joinedAt), {
				maxSize: layout.joinedAt.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
		if (layout.leftAt !== undefined) {
			fitAndDrawText(ctx, layout.leftAt, formatDateEs(leftMs), {
				maxSize: layout.leftAt.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
	} else {
		const createdMs = typeof data.accountCreatedAt === "number" ? data.accountCreatedAt : undefined;
		const ageText = data.accountAge ?? (createdMs !== undefined ? formatDurationEs(Date.now() - createdMs) : "—");
		if (layout.accountCreatedAt !== undefined) {
			fitAndDrawText(ctx, layout.accountCreatedAt, formatDateEs(data.accountCreatedAt), {
				maxSize: layout.accountCreatedAt.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
		if (layout.accountAge !== undefined) {
			fitAndDrawText(ctx, layout.accountAge, ageText, {
				maxSize: layout.accountAge.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
		if (layout.joinedAt !== undefined) {
			fitAndDrawText(ctx, layout.joinedAt, formatDateEs(data.joinedAt ?? Date.now()), {
				maxSize: layout.joinedAt.fontSize ?? 38,
				minSize: 20,
				colour: "#F6F0FF",
				weight: "700",
			});
		}
	}

	return toAttachment(canvas, isFarewell ? "farewell.png" : "welcome.png");
}

/** Renders the Now-Playing music card template (1772x633 JPEG) when assets are present on disk. */
export async function renderMusicTemplate(data: {
	title: string;
	author: string;
	requester?: string;
	sourceName: string;
	queueTotal: number;
	artwork: Buffer | null;
}): Promise<Buffer | null> {
	const dir = path.join(TEMPLATE_ROOT, "music/canvas/now-playing");
	const layout = readJson<MusicLayout>(path.join(dir, "obey_music_layout.json"));
	const baseImage = await loadLocalImage(path.join(dir, "obey_music_base.png"));
	if (layout === null || baseImage === null) return null;

	const coverImg = await decodeRasterBuffer(data.artwork);
	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	const [cx, cy, cw, ch] = layout.cover.rect;
	const cornerRadius = layout.cover.cornerRadius ?? 22;
	ctx.save();
	roundedRect(ctx, cx, cy, cw, ch, cornerRadius);
	ctx.clip();
	if (coverImg !== null && coverImg.width > 0 && coverImg.height > 0) {
		const scale = Math.max(cw / coverImg.width, ch / coverImg.height);
		const dw = coverImg.width * scale;
		const dh = coverImg.height * scale;
		ctx.drawImage(coverImg, cx + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
	} else {
		const grad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
		grad.addColorStop(0, "#2B1F4E");
		grad.addColorStop(1, "#120E24");
		ctx.fillStyle = grad;
		ctx.fillRect(cx, cy, cw, ch);
		drawText(ctx, "OBEY", cx + cw / 2, cy + ch / 2, {
			size: 72,
			colour: "#FFD36F",
			weight: 700,
			align: "center",
			family: SANS,
		});
	}
	ctx.restore();

	fitAndDrawText(ctx, layout.title, data.title || "Sin título", {
		maxSize: 44,
		minSize: 22,
		align: "left",
		colour: "#FFFFFF",
		weight: "700",
		family: DISPLAY,
		outline: { colour: "rgba(9, 7, 20, 0.9)", width: 5 },
	});
	fitAndDrawText(ctx, layout.artist, data.author || "Artista desconocido", {
		maxSize: 26,
		minSize: 16,
		align: "left",
		colour: "#E2D7FA",
		weight: "600",
		outline: { colour: "rgba(9, 7, 20, 0.8)", width: 3 },
	});
	fitAndDrawText(ctx, layout.requester, data.requester ?? "OBEY", {
		maxSize: 24,
		minSize: 14,
		align: "center",
		colour: "#F6F0FF",
		weight: "600",
		outline: { colour: "rgba(9, 7, 20, 0.75)", width: 3 },
	});
	fitAndDrawText(ctx, layout.source, sourceDisplayName(data.sourceName), {
		maxSize: 24,
		minSize: 14,
		align: "center",
		colour: "#FFD36F",
		weight: "700",
		family: DISPLAY,
		outline: { colour: "rgba(9, 7, 20, 0.75)", width: 3 },
	});
	fitAndDrawText(ctx, layout.queue, `${String(data.queueTotal)} en cola`, {
		maxSize: 24,
		minSize: 14,
		align: "center",
		colour: "#F6F0FF",
		weight: "600",
		outline: { colour: "rgba(9, 7, 20, 0.75)", width: 3 },
	});

	return canvas.toBuffer("image/jpeg", 95);
}

/** Renders the User Profile / Rank Canvas (1772x886 PNG) including XP bar and up to 6 badges. */
export async function renderProfileTemplate(data: {
	username: string;
	handle: string;
	serverName: string;
	description: string;
	avatarUrl: string;
	activity?: string;
	accountCreatedAt?: number | string;
	joinedAt?: number | string;
	level?: number;
	currentXp?: number;
	neededXp?: number;
	ranking?: number | null;
	cash?: number;
	bank?: number;
	reputation?: number;
	songsPlayed?: number;
	listeningTime?: string;
	badges?: string[];
}): Promise<AttachmentBuilder | null> {
	const dir = path.join(TEMPLATE_ROOT, "profile/canvas/user-profile");
	const layout = readJson<ProfileLayout>(path.join(dir, "obey_profile_layout.json"));
	const baseImage = await loadLocalImage(path.join(dir, "obey_profile_base.png"));
	if (layout === null || baseImage === null) return null;

	const overlayName = layout.avatar.foregroundOverlay ?? "obey_profile_avatar_overlay.png";
	const [overlayImg, avatarBytes] = await Promise.all([
		loadLocalImage(path.join(dir, overlayName)),
		fetchPicture(data.avatarUrl, 2_500),
	]);
	const avatarImg = await decodeRasterBuffer(avatarBytes);

	const canvas = createCanvas(layout.width, layout.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(baseImage, 0, 0, layout.width, layout.height);

	drawCircularAvatar(ctx, layout.avatar.rect, avatarImg, data.username);
	if (overlayImg !== null) {
		ctx.drawImage(overlayImg, 0, 0, layout.width, layout.height);
	}

	fitAndDrawText(ctx, layout.username, data.username, {
		maxSize: layout.username.fontSize ?? 48,
		minSize: 24,
		colour: "#FAF6FF",
		weight: "700",
	});
	fitAndDrawText(ctx, layout.handle, data.handle, {
		maxSize: layout.handle.fontSize ?? 25,
		minSize: 15,
		colour: "#C5B8E4",
		weight: "500",
	});
	fitAndDrawText(ctx, layout.serverName, data.serverName, {
		maxSize: layout.serverName.fontSize ?? 25,
		minSize: 15,
		colour: "#E2D6FA",
		weight: "600",
	});
	fitAndDrawText(ctx, layout.description, data.description || "Miembro activo en OBEY", {
		maxSize: layout.description.fontSize ?? 29,
		minSize: 15,
		colour: "#D7CCE8",
		weight: "400",
	});

	if (layout.activity !== undefined) {
		fitAndDrawText(ctx, layout.activity, data.activity ?? "Activo", {
			maxSize: layout.activity.fontSize ?? 20,
			minSize: 13,
			colour: "#8BF2B4",
			weight: "700",
		});
	}
	if (layout.accountCreatedAt !== undefined) {
		fitAndDrawText(ctx, layout.accountCreatedAt, formatDateEs(data.accountCreatedAt), {
			maxSize: layout.accountCreatedAt.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}
	if (layout.joinedAt !== undefined) {
		fitAndDrawText(ctx, layout.joinedAt, formatDateEs(data.joinedAt), {
			maxSize: layout.joinedAt.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}

	const level = data.level ?? 0;
	const currentXp = data.currentXp ?? 0;
	const neededXp = data.neededXp ?? 0;
	const xpLabel =
		neededXp > 0 ? `${formatNumberEs(currentXp)} / ${formatNumberEs(neededXp)}` : `${formatNumberEs(currentXp)} XP`;
	const ratio = neededXp > 0 ? Math.max(0, Math.min(1, currentXp / neededXp)) : 0;

	if (layout.level !== undefined) {
		fitAndDrawText(ctx, layout.level, `Nv ${formatNumberEs(level)}`, {
			maxSize: layout.level.fontSize ?? 35,
			minSize: 20,
			colour: "#FFD36F",
			weight: "700",
		});
	}
	if (layout.xp !== undefined) {
		fitAndDrawText(ctx, layout.xp, xpLabel, {
			maxSize: layout.xp.fontSize ?? 24,
			minSize: 14,
			colour: "#F6F0FF",
			weight: "600",
		});
	}
	if (layout.xpProgress !== undefined) {
		const [bx, by, bw, bh] = layout.xpProgress.rect;
		const barRadius = Math.floor(bh / 2);
		ctx.save();
		roundedRect(ctx, bx, by, bw, bh, barRadius);
		ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
		ctx.fill();
		if (ratio > 0) {
			const fillWidth = Math.max(bh, Math.round(bw * ratio));
			roundedRect(ctx, bx, by, Math.min(bw, fillWidth), bh, barRadius);
			const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
			grad.addColorStop(0, "#8A63FF");
			grad.addColorStop(1, "#FFD36F");
			ctx.fillStyle = grad;
			ctx.fill();
		}
		ctx.restore();
	}
	if (layout.ranking !== undefined) {
		fitAndDrawText(
			ctx,
			layout.ranking,
			data.ranking !== undefined && data.ranking !== null && data.ranking > 0
				? `#${formatNumberEs(data.ranking)}`
				: "#—",
			{
				maxSize: layout.ranking.fontSize ?? 29,
				minSize: 18,
				colour: "#FAF6FF",
				weight: "700",
			},
		);
	}
	if (layout.cash !== undefined) {
		fitAndDrawText(ctx, layout.cash, formatNumberEs(data.cash ?? 0), {
			maxSize: layout.cash.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}
	if (layout.bank !== undefined) {
		fitAndDrawText(ctx, layout.bank, formatNumberEs(data.bank ?? 0), {
			maxSize: layout.bank.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}
	if (layout.reputation !== undefined) {
		fitAndDrawText(ctx, layout.reputation, `+${formatNumberEs(data.reputation ?? 0)}`, {
			maxSize: layout.reputation.fontSize ?? 26,
			minSize: 16,
			colour: "#FFD36F",
			weight: "700",
		});
	}
	if (layout.songsPlayed !== undefined) {
		fitAndDrawText(ctx, layout.songsPlayed, formatNumberEs(data.songsPlayed ?? 0), {
			maxSize: layout.songsPlayed.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}
	if (layout.listeningTime !== undefined) {
		fitAndDrawText(ctx, layout.listeningTime, data.listeningTime ?? "0h", {
			maxSize: layout.listeningTime.fontSize ?? 26,
			minSize: 16,
			colour: "#F6F0FF",
			weight: "700",
		});
	}

	if (layout.badges !== undefined && data.badges !== undefined && data.badges.length > 0) {
		const valid = data.badges
			.map((id) => id.trim().toLowerCase())
			.filter((id) => VALID_BADGES.has(id))
			.slice(0, layout.badges.maxVisible ?? layout.badges.slots.length);
		const badgeImages = await Promise.all(
			valid.map((id) => loadLocalImage(path.join(BADGES_ROOT, `obey_badge_${id}.png`))),
		);
		for (const [idx, img] of badgeImages.entries()) {
			const slot = layout.badges.slots.at(idx);
			if (img === null || slot === undefined) continue;
			const [sx, sy, sw, sh] = slot;
			const side = Math.min(sw, sh);
			ctx.drawImage(img, sx + (sw - side) / 2, sy + (sh - side) / 2, side, side);
		}
	}

	return toAttachment(canvas, "profile.png");
}
