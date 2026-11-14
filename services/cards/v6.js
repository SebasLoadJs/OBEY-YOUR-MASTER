'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Canvas = require('@napi-rs/canvas');
const { inspectCardImage } = require('./media');

const ROOT_DIR = path.resolve(__dirname, '../..');
const FONTS_DIR = path.join(ROOT_DIR, 'assets/fonts');
const V6_DIR = path.join(ROOT_DIR, 'assets/obey/v6_production');
const BADGES_DIR = path.join(V6_DIR, 'profile/badges/static');

const FONT_REGISTRATIONS = [
  ['DMSans-Bold.ttf', 'DM Sans Bold'],
  ['DMSans-Regular.ttf', 'DM Sans'],
  ['Genta.ttf', 'Genta'],
  ['UbuntuMono.ttf', 'UbuntuMono'],
  ['STIXGeneral.ttf', 'STIXGeneral'],
  ['Arial.ttf', 'Arial'],
  ['ArialUnicode.ttf', 'ObeyUnicode'],
  ['AppleSymbol.ttf', 'ObeySymbols'],
  ['NotoEmoji.ttf', 'ObeyEmoji'],
];

let fontsLoaded = false;
function ensureFonts() {
  if (fontsLoaded) return;
  fontsLoaded = true;
  for (const [file, family] of FONT_REGISTRATIONS) {
    try {
      Canvas.GlobalFonts.registerFromPath(path.join(FONTS_DIR, file), family);
    } catch {
      // Optional font file fallback handled by font stack
    }
  }
}

const VALID_BADGE_IDS = new Set(['crown', 'diamond', 'flame', 'gaming', 'music', 'star']);
const imageCache = new Map();
const layoutCache = new Map();
const graphemes = new Intl.Segmenter('es', { granularity: 'grapheme' });

function readJsonCached(relPath) {
  if (!layoutCache.has(relPath)) {
    const abs = path.join(V6_DIR, relPath);
    layoutCache.set(relPath, JSON.parse(fs.readFileSync(abs, 'utf8')));
  }
  return layoutCache.get(relPath);
}

async function loadV6ImageCached(relPath) {
  if (!imageCache.has(relPath)) {
    const abs = path.join(V6_DIR, relPath);
    imageCache.set(relPath, await Canvas.loadImage(fs.readFileSync(abs)));
  }
  return imageCache.get(relPath);
}

async function loadBadgeImageCached(badgeId) {
  const clean = String(badgeId || '').trim().toLowerCase().replace(/^obey_badge_/, '').replace(/\.png$/, '');
  if (!VALID_BADGE_IDS.has(clean)) return null;
  const rel = `profile/badges/static/obey_badge_${clean}.png`;
  return loadV6ImageCached(rel).catch(() => null);
}

async function loadSafeRasterImage(source) {
  if (!source) return null;
  if (Buffer.isBuffer(source)) {
    try {
      inspectCardImage(source);
      return await Canvas.loadImage(source);
    } catch {
      return null;
    }
  }
  return null;
}

function cleanText(value, fallback = '—') {
  if (value === undefined || value === null) return fallback;
  const normalized = String(value).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return normalized || fallback;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function fitAndDrawText(ctx, rect, rawText, {
  maxSize = 32,
  minSize = 14,
  align = 'left',
  color = '#F4EEFF',
  weight = '700',
  family = '"DM Sans Bold", "DM Sans", Arial, ObeyUnicode, ObeySymbols, ObeyEmoji',
} = {}) {
  const [x, y, w, h] = rect;
  const parts = [];
  let charCount = 0;
  let truncated = false;
  for (const seg of graphemes.segment(cleanText(rawText, '—'))) {
    if (charCount + seg.segment.length > 512) {
      truncated = true;
      break;
    }
    parts.push(seg.segment);
    charCount += seg.segment.length;
  }

  let text = parts.join('') + (truncated ? '…' : '');
  let fontSize = Math.min(maxSize, Math.max(minSize, Math.floor(h * 0.88) || maxSize));
  const setFont = size => {
    ctx.font = `${weight} ${size}px ${family}`;
  };

  setFont(fontSize);
  while (ctx.measureText(text).width > w && fontSize > minSize) {
    fontSize -= 1;
    setFont(fontSize);
  }

  if (ctx.measureText(text).width > w) {
    let low = 0;
    let high = parts.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (ctx.measureText(parts.slice(0, mid).join('') + '…').width <= w) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    text = parts.slice(0, low).join('') + '…';
  }

  ctx.save();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  let drawX = x;
  if (align === 'center') {
    ctx.textAlign = 'center';
    drawX = x + w / 2;
  } else if (align === 'right') {
    ctx.textAlign = 'right';
    drawX = x + w;
  } else {
    ctx.textAlign = 'left';
  }
  ctx.fillText(text, drawX, y + h / 2);
  ctx.restore();
}

function drawCircularAvatarInRect(ctx, rect, avatarImg, fallbackLabel = 'O') {
  const [x, y, w, h] = rect;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const radius = Math.min(w, h) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg) {
    const crop = Math.min(avatarImg.width, avatarImg.height);
    const sx = (avatarImg.width - crop) / 2;
    const sy = (avatarImg.height - crop) / 2;
    ctx.drawImage(avatarImg, sx, sy, crop, crop, x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#271D47');
    grad.addColorStop(1, '#151029');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    const initial = cleanText(fallbackLabel, 'O').slice(0, 1).toUpperCase();
    ctx.fillStyle = '#F6D47A';
    ctx.font = `700 ${Math.round(radius * 0.85)}px "DM Sans Bold", "DM Sans", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, cx, cy);
  }
  ctx.restore();
}

function formatCardDateEs(timestampMs) {
  const ms = Number(timestampMs);
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatDurationEs(durationMs) {
  const ms = Math.max(0, Number(durationMs) || 0);
  if (!Number.isFinite(ms) || ms <= 0) return '0d';
  const totalMinutes = Math.floor(ms / 60000);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalDays = Math.floor(totalHours / 24);
  if (totalDays >= 365) {
    const years = Math.floor(totalDays / 365);
    const months = Math.floor((totalDays % 365) / 30);
    return months > 0 ? `${years}a ${months}m` : `${years}a`;
  }
  if (totalDays >= 30) {
    const months = Math.floor(totalDays / 30);
    const days = totalDays % 30;
    return days > 0 ? `${months}m ${days}d` : `${months}m`;
  }
  if (totalDays >= 1) return `${totalDays}d`;
  if (totalHours >= 1) return `${totalHours}h`;
  return `${Math.max(1, totalMinutes)}min`;
}

function formatNumberEs(value) {
  const num = Number(value || 0);
  return Number.isFinite(num) ? num.toLocaleString('es-ES') : '0';
}

function extractMembershipInput(input = {}) {
  const nested = input.data && typeof input.data === 'object' ? input.data : {};
  const meta = input.meta && typeof input.meta === 'object' ? input.meta : {};
  return {
    username: input.username ?? nested.username ?? 'Miembro',
    serverName: input.serverName ?? input.guildName ?? nested.guildName ?? 'OBEY Community',
    memberCount: input.memberCount ?? nested.memberCount ?? 0,
    message: input.message ?? meta.message,
    accountCreatedAt: input.accountCreatedAt ?? meta.accountCreatedAt,
    accountAge: input.accountAge ?? meta.accountAge,
    joinedAt: input.joinedAt ?? meta.joinedAt,
    leftAt: input.leftAt ?? meta.leftAt,
    membershipDuration: input.membershipDuration ?? meta.membershipDuration,
    showAvatar: input.showAvatar !== false,
    showServerName: input.showServerName !== false,
    showMemberCount: input.showMemberCount !== false,
    avatarBuffer: input.avatarBuffer ?? input.avatar ?? null,
  };
}

/**
 * Renders the V6 Welcome Canvas (1772x886 PNG) using obey_welcome_base.png,
 * obey_welcome_avatar_overlay.png, and obey_welcome_layout.json.
 */
async function renderV6WelcomeCard(input = {}) {
  ensureFonts();
  const relDir = 'welcome-farewell/canvas/welcome';
  const layout = readJsonCached(`${relDir}/obey_welcome_layout.json`);
  const [baseImg, overlayImg] = await Promise.all([
    loadV6ImageCached(`${relDir}/obey_welcome_base.png`),
    loadV6ImageCached(`${relDir}/${layout.avatar.foregroundOverlay}`),
  ]);

  const parsed = extractMembershipInput(input);
  const avatarImg = parsed.showAvatar ? await loadSafeRasterImage(parsed.avatarBuffer) : null;

  const canvas = Canvas.createCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(baseImg, 0, 0, layout.width, layout.height);

  drawCircularAvatarInRect(ctx, layout.avatar.rect, avatarImg, parsed.username);
  ctx.drawImage(overlayImg, 0, 0, layout.width, layout.height);

  fitAndDrawText(ctx, layout.username.rect, parsed.username, {
    maxSize: layout.username.fontSize,
    minSize: 28,
    align: layout.username.align,
    color: '#FAF6FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.serverName.rect, parsed.showServerName ? parsed.serverName : 'OBEY Community', {
    maxSize: layout.serverName.fontSize,
    minSize: 18,
    align: layout.serverName.align,
    color: '#EAE0FF',
    weight: '600',
  });
  fitAndDrawText(ctx, layout.message.rect, parsed.message || '¡Bienvenido a la comunidad!', {
    maxSize: layout.message.fontSize,
    minSize: 15,
    align: layout.message.align,
    color: '#D7CCE8',
    weight: '500',
  });

  const memberCountText = parsed.showMemberCount ? `#${formatNumberEs(parsed.memberCount)}` : '—';
  fitAndDrawText(ctx, layout.memberCount.rect, memberCountText, {
    maxSize: layout.memberCount.fontSize,
    minSize: 20,
    align: layout.memberCount.align,
    color: '#F6F0FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.accountCreatedAt.rect, parsed.accountCreatedAt || '—', {
    maxSize: layout.accountCreatedAt.fontSize,
    minSize: 20,
    align: layout.accountCreatedAt.align,
    color: '#F6F0FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.accountAge.rect, parsed.accountAge || '—', {
    maxSize: layout.accountAge.fontSize,
    minSize: 20,
    align: layout.accountAge.align,
    color: '#F6F0FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.joinedAt.rect, parsed.joinedAt || '—', {
    maxSize: layout.joinedAt.fontSize,
    minSize: 20,
    align: layout.joinedAt.align,
    color: '#F6F0FF',
    weight: '700',
  });

  return canvas.encode('png');
}

/**
 * Renders the V6 Farewell Canvas (1772x886 PNG) using obey_farewell_base.png,
 * obey_farewell_avatar_overlay.png, and obey_farewell_layout.json.
 */
async function renderV6FarewellCard(input = {}) {
  ensureFonts();
  const relDir = 'welcome-farewell/canvas/farewell';
  const layout = readJsonCached(`${relDir}/obey_farewell_layout.json`);
  const [baseImg, overlayImg] = await Promise.all([
    loadV6ImageCached(`${relDir}/obey_farewell_base.png`),
    loadV6ImageCached(`${relDir}/${layout.avatar.foregroundOverlay}`),
  ]);

  const parsed = extractMembershipInput(input);
  const avatarImg = parsed.showAvatar ? await loadSafeRasterImage(parsed.avatarBuffer) : null;

  const canvas = Canvas.createCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(baseImg, 0, 0, layout.width, layout.height);

  drawCircularAvatarInRect(ctx, layout.avatar.rect, avatarImg, parsed.username);
  ctx.drawImage(overlayImg, 0, 0, layout.width, layout.height);

  fitAndDrawText(ctx, layout.username.rect, parsed.username, {
    maxSize: layout.username.fontSize,
    minSize: 28,
    align: layout.username.align,
    color: '#FAF6FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.serverName.rect, parsed.showServerName ? parsed.serverName : 'OBEY Community', {
    maxSize: layout.serverName.fontSize,
    minSize: 18,
    align: layout.serverName.align,
    color: '#EAE0FF',
    weight: '600',
  });
  fitAndDrawText(ctx, layout.message.rect, parsed.message || 'Esperamos volver a verte pronto', {
    maxSize: layout.message.fontSize,
    minSize: 15,
    align: layout.message.align,
    color: '#D7CCE8',
    weight: '500',
  });
  fitAndDrawText(ctx, layout.membershipDuration.rect, parsed.membershipDuration || '—', {
    maxSize: layout.membershipDuration.fontSize,
    minSize: 20,
    align: layout.membershipDuration.align,
    color: '#F6F0FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.joinedAt.rect, parsed.joinedAt || '—', {
    maxSize: layout.joinedAt.fontSize,
    minSize: 20,
    align: layout.joinedAt.align,
    color: '#F6F0FF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.leftAt.rect, parsed.leftAt || '—', {
    maxSize: layout.leftAt.fontSize,
    minSize: 20,
    align: layout.leftAt.align,
    color: '#F6F0FF',
    weight: '700',
  });
  const memberCountText = parsed.showMemberCount ? `#${formatNumberEs(parsed.memberCount)}` : '—';
  fitAndDrawText(ctx, layout.memberCount.rect, memberCountText, {
    maxSize: layout.memberCount.fontSize,
    minSize: 20,
    align: layout.memberCount.align,
    color: '#F6F0FF',
    weight: '700',
  });

  return canvas.encode('png');
}

/**
 * Renders the V6 Music Now-Playing Canvas (1772x633 PNG) using
 * obey_music_base.png and obey_music_layout.json.
 */
async function renderV6MusicCard(input = {}) {
  ensureFonts();
  const relDir = 'music/canvas/now-playing';
  const layout = readJsonCached(`${relDir}/obey_music_layout.json`);
  const baseImg = await loadV6ImageCached(`${relDir}/obey_music_base.png`);
  const coverImg = await loadSafeRasterImage(input.coverBuffer || input.cover);

  const canvas = Canvas.createCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(baseImg, 0, 0, layout.width, layout.height);

  const [cx, cy, cw, ch] = layout.cover.rect;
  const cornerRadius = layout.cover.cornerRadius || 22;
  ctx.save();
  roundedRectPath(ctx, cx, cy, cw, ch, cornerRadius);
  ctx.clip();
  if (coverImg) {
    const scale = Math.max(cw / coverImg.width, ch / coverImg.height);
    const dw = coverImg.width * scale;
    const dh = coverImg.height * scale;
    ctx.drawImage(coverImg, cx + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    grad.addColorStop(0, '#2B1F4E');
    grad.addColorStop(1, '#120E24');
    ctx.fillStyle = grad;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.fillStyle = '#FFD36F';
    ctx.font = '700 72px "DM Sans Bold", "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OBEY', cx + cw / 2, cy + ch / 2);
  }
  ctx.restore();

  fitAndDrawText(ctx, layout.title.rect, cleanText(input.title, 'Sin título'), {
    maxSize: 40,
    minSize: 20,
    align: 'left',
    color: '#FFFFFF',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.artist.rect, cleanText(input.artist, 'Artista desconocido'), {
    maxSize: 26,
    minSize: 16,
    align: 'left',
    color: '#D5C7F2',
    weight: '500',
  });
  fitAndDrawText(ctx, layout.requester.rect, cleanText(input.requester, 'OBEY'), {
    maxSize: 24,
    minSize: 14,
    align: 'center',
    color: '#F6F0FF',
    weight: '600',
  });
  fitAndDrawText(ctx, layout.source.rect, cleanText(input.source || input.platformName, 'OBEY'), {
    maxSize: 24,
    minSize: 14,
    align: 'center',
    color: '#FFD36F',
    weight: '700',
  });
  fitAndDrawText(ctx, layout.queue.rect, cleanText(input.queue, '0 en cola'), {
    maxSize: 24,
    minSize: 14,
    align: 'center',
    color: '#F6F0FF',
    weight: '600',
  });

  return canvas.encode('png');
}

/**
 * Renders the V6 User Profile / Rank Canvas (1772x886 PNG) using
 * obey_profile_base.png, obey_profile_avatar_overlay.png, obey_profile_layout.json,
 * and up to 6 static badges.
 */
async function renderV6ProfileCard(input = {}) {
  ensureFonts();
  const relDir = 'profile/canvas/user-profile';
  const layout = readJsonCached(`${relDir}/obey_profile_layout.json`);
  const [baseImg, overlayImg] = await Promise.all([
    loadV6ImageCached(`${relDir}/obey_profile_base.png`),
    loadV6ImageCached(`${relDir}/${layout.avatar.foregroundOverlay}`),
  ]);

  const textXp = input.text && typeof input.text === 'object' ? input.text : {};
  const levelVal = input.level ?? textXp.cur_level ?? 0;
  const currentXp = input.currentXp ?? textXp.current ?? input.xp ?? 0;
  const neededXp = input.neededXp ?? textXp.needed ?? 0;
  const rawPct = input.xpPercent ?? textXp.percent ?? (neededXp > 0 ? (Number(currentXp) / Number(neededXp)) * 100 : 0);
  const progressRatio = Math.max(0, Math.min(1, Number(rawPct || 0) / 100));
  const rankVal = input.ranking ?? textXp.rank;
  const xpText = input.xpLabel || (neededXp ? `${formatNumberEs(currentXp)} / ${formatNumberEs(neededXp)}` : `${formatNumberEs(currentXp)} XP`);

  const avatarImg = await loadSafeRasterImage(input.avatarBuffer || input.avatar);

  const canvas = Canvas.createCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(baseImg, 0, 0, layout.width, layout.height);

  drawCircularAvatarInRect(ctx, layout.avatar.rect, avatarImg, input.username);
  ctx.drawImage(overlayImg, 0, 0, layout.width, layout.height);

  const username = cleanText(input.username, 'Usuario');
  const handle = input.handle || (input.tag ? `@${input.tag}` : `@${username.toLowerCase().replace(/\s+/g, '')}`);

  fitAndDrawText(ctx, layout.username.rect, username, { maxSize: layout.username.fontSize, minSize: 24, align: layout.username.align, color: '#FAF6FF', weight: '700' });
  fitAndDrawText(ctx, layout.handle.rect, handle, { maxSize: layout.handle.fontSize, minSize: 15, align: layout.handle.align, color: '#C5B8E4', weight: '500' });
  fitAndDrawText(ctx, layout.serverName.rect, input.serverName || input.guildName || 'OBEY Community', { maxSize: layout.serverName.fontSize, minSize: 15, align: layout.serverName.align, color: '#E2D6FA', weight: '600' });
  fitAndDrawText(ctx, layout.description.rect, input.description || 'Miembro activo en OBEY', { maxSize: layout.description.fontSize, minSize: 15, align: layout.description.align, color: '#D7CCE8', weight: '400' });
  fitAndDrawText(ctx, layout.activity.rect, input.activity || 'Activo', { maxSize: layout.activity.fontSize, minSize: 13, align: layout.activity.align, color: '#8BF2B4', weight: '700' });

  fitAndDrawText(ctx, layout.accountCreatedAt.rect, input.accountCreatedAt || '—', { maxSize: layout.accountCreatedAt.fontSize, minSize: 16, align: layout.accountCreatedAt.align, color: '#F6F0FF', weight: '700' });
  fitAndDrawText(ctx, layout.joinedAt.rect, input.joinedAt || '—', { maxSize: layout.joinedAt.fontSize, minSize: 16, align: layout.joinedAt.align, color: '#F6F0FF', weight: '700' });
  fitAndDrawText(ctx, layout.level.rect, `Nv ${formatNumberEs(levelVal)}`, { maxSize: layout.level.fontSize, minSize: 20, align: layout.level.align, color: '#FFD36F', weight: '700' });
  fitAndDrawText(ctx, layout.xp.rect, xpText, { maxSize: layout.xp.fontSize, minSize: 14, align: layout.xp.align, color: '#F6F0FF', weight: '600' });

  // XP progress bar
  const [bx, by, bw, bh] = layout.xpProgress.rect;
  const barRadius = Math.floor(bh / 2);
  ctx.save();
  roundedRectPath(ctx, bx, by, bw, bh, barRadius);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  if (progressRatio > 0) {
    const fillW = Math.max(bh, Math.round(bw * progressRatio));
    roundedRectPath(ctx, bx, by, Math.min(bw, fillW), bh, barRadius);
    const barGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    barGrad.addColorStop(0, '#8A63FF');
    barGrad.addColorStop(1, '#FFD36F');
    ctx.fillStyle = barGrad;
    ctx.fill();
  }
  ctx.restore();

  fitAndDrawText(ctx, layout.ranking.rect, rankVal ? `#${formatNumberEs(rankVal)}` : '#—', { maxSize: layout.ranking.fontSize, minSize: 18, align: layout.ranking.align, color: '#FAF6FF', weight: '700' });
  fitAndDrawText(ctx, layout.cash.rect, formatNumberEs(input.cash ?? 0), { maxSize: layout.cash.fontSize, minSize: 16, align: layout.cash.align, color: '#F6F0FF', weight: '700' });
  fitAndDrawText(ctx, layout.bank.rect, formatNumberEs(input.bank ?? 0), { maxSize: layout.bank.fontSize, minSize: 16, align: layout.bank.align, color: '#F6F0FF', weight: '700' });
  fitAndDrawText(ctx, layout.reputation.rect, `+${formatNumberEs(input.reputation ?? 0)}`, { maxSize: layout.reputation.fontSize, minSize: 16, align: layout.reputation.align, color: '#FFD36F', weight: '700' });
  fitAndDrawText(ctx, layout.songsPlayed.rect, formatNumberEs(input.songsPlayed ?? 0), { maxSize: layout.songsPlayed.fontSize, minSize: 16, align: layout.songsPlayed.align, color: '#F6F0FF', weight: '700' });
  fitAndDrawText(ctx, layout.listeningTime.rect, cleanText(input.listeningTime, '0h'), { maxSize: layout.listeningTime.fontSize, minSize: 16, align: layout.listeningTime.align, color: '#F6F0FF', weight: '700' });

  const requestedBadges = Array.isArray(input.badges)
    ? input.badges
    : ['crown', 'diamond', 'flame', 'gaming', 'music', 'star'];
  const maxBadges = layout.badges.maxVisible || layout.badges.slots.length;
  const visibleBadges = requestedBadges.slice(0, maxBadges);
  const badgeImages = await Promise.all(visibleBadges.map(loadBadgeImageCached));

  for (let i = 0; i < visibleBadges.length; i += 1) {
    const img = badgeImages[i];
    const slot = layout.badges.slots[i];
    if (!img || !slot) continue;
    const [sx, sy, sw, sh] = slot;
    const side = Math.min(sw, sh);
    ctx.drawImage(img, sx + (sw - side) / 2, sy + (sh - side) / 2, side, side);
  }

  return canvas.encode('png');
}

module.exports = {
  V6_DIR,
  BADGES_DIR,
  VALID_BADGE_IDS: [...VALID_BADGE_IDS],
  formatCardDateEs,
  formatDurationEs,
  renderV6WelcomeCard,
  renderV6FarewellCard,
  renderV6MusicCard,
  renderV6ProfileCard,
};
