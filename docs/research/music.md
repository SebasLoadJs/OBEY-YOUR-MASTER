# Music product specification

## Product boundaries

- Public landing and authentication are shared; guild dashboard and personal player have independent layouts, state, routes, navigation and themes. Next.js App Router + React, Hono API and Socket.IO. Keep existing Vite dashboard during migration; remove only after parity. npm Workspaces, Turborepo; do not migrate to pnpm by default.
- Guild control: Discord voice session, queue shared by guild, guild-specific policy. Personal player: independent session scoped to account. Activity/shared room: host and guests, authoritative timeline; no automatic merging of sessions. NyxLink remains the sole Discord audio client, no native voice core and no own unauthorized catalogue or CDN.
- Routes: /player, /explore, /library, /rooms, /artist/[id], /album/[id], /playlist/[id]; /dashboard/[guildId]/music controls guild only. Route names are target design, not existing endpoints.

## Playback state and permissions

Use explicit session kind and revision, playback ID, track identity, position anchor and timestamp; accept commands only for correct guild/user/room and current revision. Authoritative queue changes serialized. State: idle → connecting → playing ↔ paused; buffering/recovering/error/ended are distinct. Stop wins over automatic reconnect/autoplay. DJ/manager roles and named users can be selected where appropriate; ordinary members can request tracks/vote; requester removal limited to own queued item; seek, stop, volume, reorder and filters separately configurable. Native voice/channel membership and Discord hierarchy remain enforced. Room host transfers ownership explicitly; invitations expire and can be revoked.

## Immersive visual system

Living-colors equivalent is a personal-player preference, not a global admin theme. Extract artwork palette once per track identity/version; validate remote image URL and access, cap decode size, cache by artwork hash. Derive accessible semantic CSS tokens (background/surface/text/accent/focus/border), transition atomically with current playback revision; dark/light/default, accent-only, full adaptive and ambient modes. On decode failure use default theme. Preserve reduced-motion, contrast, mobile battery and CPU; pause ambient animation when hidden/paused per preference. UI layout includes sidebar, search, library, queue, player, fullscreen lyrics and artwork. Do not tint semantic danger/success indicators indiscriminately. Proposed color extraction candidates: Color Thief or node-vibrant (choose one after compatibility/license test), Culori, CSS variables, Motion; WebGL/Canvas only when needed. No manual background per track.

Lyrics: show static/line/word/syllable only when source timing supports it; translations and secondary vocal parts only when supplied; no synthetic timing, no unofficial provider credentials. Synchronize by position anchor, seek and pause, resync after disconnect. AMLL is a reference pending license review; no automatic AGPL adoption. Actual audio-reactive analyser only with authorized browser audio signal; otherwise ambient animation labeled as such. HLS experiments gated off until rights, source, auth, CORS, Opus/fMP4 browser matrix, token expiry and seek/reconnect verified. NodeLink session IDs are not authorization tokens; no node password exposed. No audio caching or rebroadcast without permission.

## Product journeys

1. First-time listener signs in, picks private preferences, searches, queues song; distinguish unavailable source and no result. Show guided tips without blocking playback.
2. User switches song: playback revision changes, artwork/lyrics update, theme transitions, history records qualified playback once. Skip failures do not falsely increment statistics.
3. User enters guild dashboard: stable theme and different queue; action denied explains requirement; personal queue unaffected.
4. Host shares expiring link; participant joins, sees authoritative queue; guest with permission votes; host transfer and disconnect recover without split ownership.
5. Library edits: owner selects collaborators, changes privacy, revokes access; imports show skipped/failed/duplicate results. Social comparison explicitly opt-in. Music recap counts defined qualified listening, not fabricated listens.

## Verification

Unit: state transitions, color contrast, timing interpolation, idempotency, permissions, stale revisions. Contract: API and socket event version, guild/personal isolation. Browser: mobile/desktop, reduced motion, keyboard, autoplay restrictions, network offline, no stale artwork. Real staging: two guilds and separate personal account, Lavalink/NodeLink failover, HLS compatibility only after authorization. References R01–R06 in sources.md. No authenticated competitor session inspected yet.
