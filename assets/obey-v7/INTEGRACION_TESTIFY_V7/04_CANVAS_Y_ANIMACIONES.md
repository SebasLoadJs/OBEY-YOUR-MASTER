# Canvas y animaciones

Conservar los layouts aprobados. Reutilizar @napi-rs/canvas de Testify; no convertir imágenes de Canvas en emojis.

## CANVAS-WELCOME

- Código: `src/lib/canvas/welcomeCard.util.ts` — renderWelcomeCard
- Disparador: src/events/create/guildMemberAdd.event.ts
- Acción: Reuse approved background + overlay + layout; preserve configure/DM/permissions behavior; replace renderer presentation only.
- Archivos:
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/welcome/obey_welcome_avatar_overlay.png`
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/welcome/obey_welcome_base.png`
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/welcome/obey_welcome_layout.json`

## CANVAS-FAREWELL

- Código: `src/lib/canvas/welcomeCard.util.ts` — renderWelcomeCard (shared renderer candidate; verify actual goodbye caller)
- Disparador: src/events/create/guildMemberRemove.event.ts
- Acción: Implement separate farewell template selection; keep dynamic member/avatar and configured channel; no static data.
- Archivos:
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/farewell/obey_farewell_avatar_overlay.png`
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/farewell/obey_farewell_base.png`
  - `AB_Produccion/produccion-v6/welcome-farewell/canvas/farewell/obey_farewell_layout.json`

## CANVAS-MUSIC

- Código: `src/lib/canvas/musicCard.util.ts` — renderMusicCard
- Disparador: NyxLink track start / refresh panel after migration
- Acción: Use approved layout + artwork + current track; not every tick; state revisions; no native Testify playback dependency.
- Archivos:
  - `AB_Produccion/produccion-v6/music/canvas/now-playing/obey_music_base.png`
  - `AB_Produccion/produccion-v6/music/canvas/now-playing/obey_music_layout.json`

## CANVAS-PROFILE

- Código: `src/commands/info/profile.command.ts` — New profile renderer; use existing canvas primitives
- Disparador: /profile display
- Acción: Map layout keys; omit roles; data from profile, levelling, economy, reputation, music history; no fake data, handle absent fields.
- Archivos:
  - `AB_Produccion/produccion-v6/profile/canvas/user-profile/obey_profile_avatar_overlay.png`
  - `AB_Produccion/produccion-v6/profile/canvas/user-profile/obey_profile_base.png`
  - `AB_Produccion/produccion-v6/profile/canvas/user-profile/obey_profile_layout.json`

## Contratos y estados
- Leer cada JSON de layout y validar límites/coord. Perfil: avatar, username, handle, serverName, description, activity, accountCreatedAt, joinedAt, level, xp, xpProgress, ranking, cash, bank, reputation, songsPlayed, listeningTime, badges. No roles. Si un dato no existe, indicar no disponible, nunca inventar.
- Insignias estáticas: usar solo las concedidas realmente, no confundir corona/estrella funcionales con logros.
- A: idle/result/motion. Reproducción verificada visualmente: idle es play, result es pausa, motion muestra barras; otras familias requieren verificación semántica antes de asignar estados.
- M01–M08, M11–M29: aprobados; animación opcional con alternativa estática. M09/M10 excluidos. X01–X06: póster aprobado, movimiento pendiente, no publicar GIF automáticamente.
- P y D: banners e ilustraciones opcionales para paneles grandes, no para confirmaciones pequeñas. P22 no reemplaza el rank de Testify automáticamente.
- Juegos/casino: Testify tiene renderizadores de tablero, cartas, roulette y slot; no alterar geometría de reglas, valores ni resultados. Integrar símbolos G088–G103 solo si existe correspondencia exacta con símbolos del juego; no inventar probabilidades.
