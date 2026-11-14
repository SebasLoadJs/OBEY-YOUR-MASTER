'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const Canvas = require('@napi-rs/canvas');

const REPO = path.resolve(__dirname, '..');
const { validateAssets, validateSelectedAssets } = require('../services/assets/pipeline');
const { validateProductionAssets } = require('../services/assets/production');
const { contract, createRegistry } = require('../services/assets/registry');
const { assetFor } = require('../services/assets/production');
const { map: systemMap } = require('../services/assets/system');
const { renderBoard } = require('../services/games/board');
const { inspectCardImage } = require('../services/cards/media');
const { cardJob } = require('../services/cards/job');
const {
  renderWelcomeCard,
  renderLeaveCard,
  renderV6WelcomeCard,
  renderV6FarewellCard,
  renderV6MusicCard,
  renderV6ProfileCard,
} = require('../services/cards/renderer');
const { renderConfiguredWelcomeCard, renderConfiguredLeaveCard } = require('../services/cards/index');
const renderRankCard = require('../services/cards/rankcard');
const { renderNowPlayingCard } = require('../services/music/embeds');
const { platform } = require('../services/music/platforms');

const runtimeMap = JSON.parse(
  fs.readFileSync(path.join(REPO, '.runtime/emojis/application-emojis.json'), 'utf8')
);
const prodCatalog = JSON.parse(
  fs.readFileSync(path.join(REPO, 'assets/obey/production/catalog.json'), 'utf8')
);

function makeSamplePng(w = 128, h = 128, color = '#7C5CFF') {
  const c = Canvas.createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c.toBuffer('image/png');
}

test('validateSelectedAssets, validateProductionAssets, and validateAssets pass contract checks with 339 production and 89 legacy entries without emoji binaries on disk', async () => {
  const [selectedPlan, prodItems, legacyItems] = await Promise.all([
    validateSelectedAssets(),
    validateProductionAssets(),
    validateAssets(),
  ]);
  assert.equal(selectedPlan.length, 339);
  assert.equal(prodItems.length, 339);
  assert.equal(legacyItems.length, 89);

  const entries = Object.values(prodCatalog.entries);
  assert.equal(entries.length, 339);
  assert.equal(entries.filter(e => !e.animated).length, 300);
  assert.equal(entries.filter(e => e.animated).length, 39);
  assert.equal(Object.keys(prodCatalog.aliases).length, 485);
  assert.equal(Object.keys(contract.selected.aliases).length, 485);
});

test('createRegistry resolves all 339 active Discord snowflakes with no local emoji PNG/GIF files and keeps M09/M10 excluded', () => {
  for (const key of ['motion.character-sobre', 'motion.character-gracias', 'motion.m09', 'motion.m10']) {
    assert.equal(contract.selected.assets[key], undefined, key);
    assert.equal(prodCatalog.entries[key], undefined, key);
    assert.equal(contract.selected.uploadPlan.some(u => u.key === key), false, key);
  }

  const liveReg = createRegistry(runtimeMap, runtimeMap.applicationId);
  assert.equal(Object.keys(runtimeMap.emojis).length, 339);
  assert.equal(Object.keys(runtimeMap.failures || {}).length, 0);
  for (const item of contract.selected.uploadPlan) {
    const prod = prodCatalog.entries[item.key];
    assert.ok(prod, item.key);
    assert.equal(fs.existsSync(path.join(REPO, 'assets/obey/production', prod.file)), false, prod.file);
    const resolved = liveReg.emoji(item.key);
    assert.match(resolved.id || '', /^[1-9]\d{16,19}$/, item.key);
    assert.equal(resolved.name, item.name, item.key);
    assert.equal(resolved.animated, Boolean(item.animated), item.key);
    assert.equal(resolved.id, runtimeMap.emojis[item.key]?.id, item.key);
  }

  const sobre = liveReg.emoji('emoji.sobre');
  const gracias = liveReg.emoji('emoji.gracias');
  assert.equal(sobre.id, '1559654887896387687');
  assert.equal(sobre.animated, false);
  assert.equal(gracias.id, '1559654888957550664');
  assert.equal(gracias.animated, false);
});

test('C15 JioSaavn stays excluded and C01-C14, G006/G021/G022/G030, and B66 resolve actively', () => {
  assert.equal(contract.selected.uploadPlan.some(u => u.key === 'brand.jiosaavn'), false);
  assert.equal(prodCatalog.entries['brand.jiosaavn'], undefined);
  assert.equal(fs.existsSync(path.join(REPO, 'assets/obey/production/brand_jiosaavn.png')), false);
  assert.equal(contract.selected.assets['brand.jiosaavn']?.fixtureOnly, true);

  const meta = platform('https://www.jiosaavn.com/song/test', 'jiosaavn');
  assert.equal(meta.name, 'JioSaavn');
  assert.equal(meta.key, 'brand.jiosaavn');
  assert.equal(meta.emoji, '');

  const liveReg = createRegistry(runtimeMap, runtimeMap.applicationId);
  assert.equal(liveReg.emoji('brand.jiosaavn').id, undefined);
  assert.equal(liveReg.markup('brand.jiosaavn'), '🔗');

  for (const key of [
    'brand.spotify', 'brand.youtube', 'brand.youtubemusic', 'brand.applemusic',
    'brand.soundcloud', 'brand.deezer', 'brand.twitch', 'brand.bandcamp',
    'brand.discord', 'brand.github', 'brand.tiktok', 'brand.x',
    'brand.paypal', 'brand.patreon',
  ]) {
    assert.ok(prodCatalog.entries[key], key);
    assert.match(liveReg.emoji(key).id || '', /^[1-9]\d{16,19}$/, key);
  }

  const expected = {
    'icon.star': '1559654855851909280',
    'icon.crown': '1560097327597887629',
    'icon.boost': '1560097328738861106',
    'icon.cake': '1560097340616867990',
  };
  for (const [key, expectedId] of Object.entries(expected)) {
    assert.equal(contract.selected.uploadPlan.some(u => u.key === key), true, key);
    assert.ok(prodCatalog.entries[key], key);
    assert.equal(liveReg.emoji(key).id, expectedId, key);
  }

  assert.equal(contract.selected.aliases['cap.b66'], 'icon.equalizer');
  assert.equal(prodCatalog.aliases['cap.b66'], 'icon.equalizer');
  assert.match(liveReg.emoji('cap.b66').id || '', /^[1-9]\d{16,19}$/);
});

test('assets/obey contains only runtime JSON maps and v6_production Canvas files (no catalog dirs or ZIPs)', () => {
  const obeyDir = path.join(REPO, 'assets/obey');
  const entries = fs.readdirSync(obeyDir).sort();
  assert.deepEqual(entries, [
    'catalog-expression-overrides.json',
    'legacy-message-emojis.json',
    'music-keys.json',
    'presentation.json',
    'production',
    'registry.json',
    'system-emoji-map.json',
    'v6_production',
    'web-emoji-images.json',
    'web-icon-map.json',
  ]);
  assert.deepEqual(fs.readdirSync(path.join(obeyDir, 'production')), ['catalog.json']);
  for (const removed of [
    'OBEY_PRODUCCION_APROBADOS_V6.zip',
    'assets',
    'selected',
    'catalog-eventos',
    'g-catalog-v6',
    'gif-aprobados-v6',
    'idiomas-v6',
    'ui-state-catalog',
    'expansion-20261020',
    'growth-proposals',
    'platforms',
    'INDICE_PAQUETE_MAESTRO.json',
    'PRE_SYNC_DISCORD_MANIFEST.json',
    'discord_cloud_emojis.json',
  ]) {
    assert.equal(fs.existsSync(path.join(obeyDir, removed)), false, removed);
  }

  const v6Files = [];
  function walk(dir, base = dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, base);
      else v6Files.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  }
  walk(path.join(obeyDir, 'v6_production'));
  assert.deepEqual(v6Files.sort(), [
    'music/canvas/now-playing/obey_music_base.png',
    'music/canvas/now-playing/obey_music_layout.json',
    'profile/badges/static/obey_badge_crown.png',
    'profile/badges/static/obey_badge_diamond.png',
    'profile/badges/static/obey_badge_flame.png',
    'profile/badges/static/obey_badge_gaming.png',
    'profile/badges/static/obey_badge_music.png',
    'profile/badges/static/obey_badge_star.png',
    'profile/canvas/user-profile/obey_profile_avatar_overlay.png',
    'profile/canvas/user-profile/obey_profile_base.png',
    'profile/canvas/user-profile/obey_profile_layout.json',
    'welcome-farewell/canvas/farewell/obey_farewell_avatar_overlay.png',
    'welcome-farewell/canvas/farewell/obey_farewell_base.png',
    'welcome-farewell/canvas/farewell/obey_farewell_layout.json',
    'welcome-farewell/canvas/welcome/obey_welcome_avatar_overlay.png',
    'welcome-farewell/canvas/welcome/obey_welcome_base.png',
    'welcome-farewell/canvas/welcome/obey_welcome_layout.json',
  ]);
});

test('Canvas V6 renders Welcome, Farewell, Profile/Rank (1772x886) and Music (1772x633) PNG buffers', async () => {
  const samplePng = makeSamplePng();

  const welcomeDirect = await renderV6WelcomeCard({
    username: 'Kuro',
    serverName: 'OBEY HQ',
    memberCount: 128,
    accountCreatedAt: '01/02/2020',
    accountAge: '6a 9m',
    joinedAt: '14/11/2026',
    message: '¡Bienvenido al dominio!',
    avatarBuffer: samplePng,
  });
  assert.deepEqual(inspectCardImage(welcomeDirect), { type: 'image/png', width: 1772, height: 886 });

  const farewellDirect = await renderV6FarewellCard({
    username: 'Kuro',
    serverName: 'OBEY HQ',
    memberCount: 127,
    membershipDuration: '1a 3m',
    joinedAt: '01/08/2025',
    leftAt: '14/11/2026',
    message: 'Hasta la próxima sesión',
    avatarBuffer: samplePng,
  });
  assert.deepEqual(inspectCardImage(farewellDirect), { type: 'image/png', width: 1772, height: 886 });

  const musicDirect = await renderV6MusicCard({
    title: 'After Dark',
    artist: 'Mr.Kitty',
    requester: '@Kuro',
    source: 'Spotify',
    queue: '3 en cola',
    coverBuffer: samplePng,
  });
  assert.deepEqual(inspectCardImage(musicDirect), { type: 'image/png', width: 1772, height: 633 });

  const profileDirect = await renderV6ProfileCard({
    username: 'Kuro',
    handle: '@kuro',
    serverName: 'OBEY HQ',
    description: 'Explorador de OBEY',
    activity: 'En línea',
    accountCreatedAt: '01/02/2020',
    joinedAt: '14/11/2026',
    level: 24,
    currentXp: 3400,
    neededXp: 5000,
    xpPercent: 68,
    ranking: 3,
    cash: 1520,
    bank: 8400,
    reputation: 19,
    songsPlayed: 74,
    listeningTime: '12h',
    badges: ['crown', 'diamond', 'flame', 'gaming', 'music', 'star'],
    avatarBuffer: samplePng,
  });
  assert.deepEqual(inspectCardImage(profileDirect), { type: 'image/png', width: 1772, height: 886 });

  const settingsMap = new Map([
    ['welcome.pb', true],
    ['welcome.membercount', true],
    ['welcome.servername', true],
    ['welcome.msg', 'Hola {user} en {server}'],
    ['leave.pb', true],
    ['leave.membercount', true],
    ['leave.servername', true],
  ]);
  const settings = { get: (_gid, key) => settingsMap.get(key) };
  const member = {
    guild: { id: 'g1', name: 'OBEY HQ', memberCount: 42 },
    joinedTimestamp: Date.UTC(2025, 0, 10),
    user: {
      username: 'Kuro',
      discriminator: '0',
      createdTimestamp: Date.UTC(2020, 4, 15),
      displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/1/abc.png',
    },
  };
  const fakeMedia = { optional: async () => samplePng };
  const fakeAssets = { background: async () => ({ managed: false }) };
  const inProcRenderer = {
    render: async (kind, prepare) => {
      const payload = cardJob(kind, await prepare());
      return kind === 'leave' ? renderLeaveCard(payload) : renderWelcomeCard(payload);
    },
  };

  const configuredWelcome = await renderConfiguredWelcomeCard(settings, member, {
    media: fakeMedia,
    assets: fakeAssets,
    renderer: inProcRenderer,
  });
  assert.deepEqual(inspectCardImage(configuredWelcome), { type: 'image/png', width: 1772, height: 886 });

  const configuredLeave = await renderConfiguredLeaveCard(settings, member, {
    media: fakeMedia,
    assets: fakeAssets,
    renderer: inProcRenderer,
  });
  assert.deepEqual(inspectCardImage(configuredLeave), { type: 'image/png', width: 1772, height: 886 });

  const rankBuf = await renderRankCard({
    avatar: samplePng,
    username: 'Kuro',
    text: { cur_level: 11, rank: 2, percent: 55, current: 550, needed: 1000 },
    voice: { cur_level: 5, rank: 4, percent: 25, current: 250, needed: 1000 },
  });
  assert.deepEqual(inspectCardImage(rankBuf), { type: 'image/png', width: 1772, height: 886 });

  const npBuf = await renderNowPlayingCard(
    { info: { title: 'Test Song', author: 'OBEY Band', requester: 'Kuro', sourceName: 'spotify' }, coverBuffer: samplePng },
    { queue: [{}, {}] }
  );
  assert.deepEqual(inspectCardImage(npBuf), { type: 'image/png', width: 1772, height: 633 });
});

test('board-image resolves Snake tokens via production catalog and Discord CDN without local emoji files', async () => {
  const liveReg = createRegistry(runtimeMap, runtimeMap.applicationId);
  const snakeTokens = ['🟢', '🟩', '💀', '⬛', '🍎', '🔷', '🟦', '🔹', '🍔', '🍇', '🍊', '🍕', '🥪', '🥙', '🥗', '🥐', '🍿', '🥓', '🌯', '🍗', '🥟'];
  for (const tok of snakeTokens) {
    const key = systemMap.unicode[tok];
    assert.ok(key, tok);
    const asset = assetFor(key);
    assert.equal(fs.existsSync(asset.path), false, asset.file);
    assert.match(liveReg.imageURL(key) || '', /^https:\/\/cdn\.discordapp\.com\/emojis\/[1-9]\d{16,19}\.png$/, key);
  }
  await assert.rejects(() => renderBoard(''), /INVALID_BOARD/);
  await assert.rejects(() => renderBoard('?'), /UNSUPPORTED_BOARD_TOKEN/);
});
