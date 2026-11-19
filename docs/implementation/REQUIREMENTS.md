# OBEY V7 — Matriz de Trazabilidad de Requisitos

Total de requisitos registrados: **47** (44 tareas de `07_BACKLOG.csv` + 3 subrequisitos de cobertura).

| ID | Fase | Requisito | Estado | Evidencia / Bloqueo |
|---|---|---|---|---|
| `F0-01` | F0 | Inventario y fijación commits | verificado automáticamente | inventory.json generated from live filesystem (120 commands, 59 models, 55 repos, 59 API routes, 45 events, 10 jobs, 59 dashboard features) |
| `F0-02` | F0 | Backup y restauración | pendiente | Implement and verify F0-02 |
| `F0-03` | F0 | Catálogo activos V6 e idiomas | verificado automáticamente | v7Assets.test.ts (2/2) + locales.test.ts (41/41 across 8 locales) + SHA-256 assets-manifest.json |
| `F1-01` | F1 | Importar Testify con créditos | verificado automáticamente | Testify v2.4.4 MIT core imported; obey@2.4.4 on master |
| `F1-02` | F1 | Línea base Node 24 y build | en ejecución | npm run typecheck and build:dashboard exit 0 on Node v22.23.2 |
| `F1-03` | F1 | Arranque Discord de prueba | verificado automáticamente | Live daemon ready on 127.0.0.1:3002 (7 guilds, 99 commands, /api/health ok) |
| `F2-01` | F2 | Marca, idioma y tema OBEY | pendiente | Implement and verify F2-01 |
| `F2-02` | F2 | Registro modular y defineCommand | pendiente | Implement and verify F2-02 |
| `F2-03` | F2 | Workspaces pnpm/Turborepo | pendiente | Implement and verify F2-03 |
| `F2-04` | F2 | Discord UI Components V2 | pendiente | Implement and verify F2-04 |
| `F3-01` | F3 | Mapeo schemas y dry-run | pendiente | Implement and verify F3-01 |
| `F3-02` | F3 | Moderación, apelaciones y logs | pendiente | Implement and verify F3-02 |
| `F3-03` | F3 | AutoMod, seguridad y roles | pendiente | Implement and verify F3-03 |
| `F3-04` | F3 | Tickets y modmail | pendiente | Implement and verify F3-04 |
| `F3-05` | F3 | Economía, niveles y perfiles | pendiente | Implement and verify F3-05 |
| `F3-06` | F3 | Bienvenida, despedida y Canvas | en ejecución | WelcomePage.test.tsx (25/25) + Canvas V6 live preview |
| `F3-07` | F3 | Roles, voz, invites, giveaways, cumpleaños | pendiente | Implement and verify F3-07 |
| `F3-08` | F3 | Anime, colecciones, juegos y sistemas propios | pendiente | Implement and verify F3-08 |
| `F3-09` | F3 | Builder, notificaciones, sticky y plantillas | pendiente | Implement and verify F3-09 |
| `F4-01` | F4 | Desactivar audio Testify | pendiente | Implement and verify F4-01 |
| `F4-02` | F4 | Adaptador NyxLink | en ejecución | NyxLink nodes nazha/millohost ready in daemon logs; musicSession.test.ts passes |
| `F4-03` | F4 | Failover y recuperación | pendiente | Implement and verify F4-03 |
| `F4-04` | F4 | Catálogo y búsqueda | pendiente | Implement and verify F4-04 |
| `F4-05` | F4 | Biblioteca, favoritos e historial | pendiente | Implement and verify F4-05 |
| `F4-06` | F4 | Letras, filtros y autoplay | pendiente | Implement and verify F4-06 |
| `F5-01` | F5 | Hono y OAuth | pendiente | Implement and verify F5-01 |
| `F5-02` | F5 | Socket.IO y revisión de estado | en ejecución | docs/verification/F5-02-socket.md (24 API tests + 3 MusicPage tests) |
| `F5-03` | F5 | Rutas de módulos y compatibilidad | pendiente | Implement and verify F5-03 |
| `F6-01` | F6 | Next.js layouts y navegación | pendiente | Implement and verify F6-01 |
| `F6-02` | F6 | Design system y componentes | en ejecución | cmdk, vaul, recharts, @tanstack/react-table, react-hook-form, zustand, embla, dnd-kit, framer-motion, sonner wired; Jest + linters + build:dashboard pass |
| `F6-03` | F6 | Dashboard administrativo | pendiente | Implement and verify F6-03 |
| `F6-04` | F6 | Páginas públicas y docs | pendiente | Implement and verify F6-04 |
| `F7-01` | F7 | Music Studio y controles | en ejecución | MusicPage.test.tsx (13/13) and edge-to-edge studio built |
| `F7-02` | F7 | Cola y menús contextuales | en ejecución | dnd-kit sortable queue implemented and built |
| `F7-03` | F7 | Catálogo, biblioteca y recomendaciones | pendiente | Implement and verify F7-03 |
| `F7-04` | F7 | Letras y portada | pendiente | Implement and verify F7-04 |
| `F8-01` | F8 | Comunidad y colecciones web | pendiente | Implement and verify F8-01 |
| `F8-02` | F8 | Card Studio y Canvas | pendiente | Implement and verify F8-02 |
| `F8-03` | F8 | Estadísticas, summary y taste match | pendiente | Implement and verify F8-03 |
| `F9-01` | F9 | Discord Activity y salas | pendiente | Implement and verify F9-01 |
| `F9-02` | F9 | Audio web, visualizador y quiz autorizados | pendiente | Implement and verify F9-02 |
| `F10-01` | F10 | CI, E2E y accesibilidad | pendiente | Implement and verify F10-01 |
| `F10-02` | F10 | Infra, backup, rollback | pendiente | Implement and verify F10-02 |
| `F10-03` | F10 | Aceptación y transición autorizada | pendiente | Implement and verify F10-03 |
| `DEP-WEB-01` | Librerías aprobadas y política de adopción | Cobertura explícita del catálogo web V7 (Next.js/React/Tailwind/shadcn, Motion, Three/R3F, Zustand/Query, dnd-kit/cmdk/Vaul/Embla/Floating UI, Recharts/WaveSurfer/Konva, Lucide/Iconify/Twemoji/Sonner, RHF/Zod/TanStack Table/Virtual/Tiptap, RGL/Howler/PartyKit, i18next/Storybook/Playwright) | verificado automáticamente | All 35 V7 web/core dependencies classified; cmdk, vaul, recharts, @tanstack/react-table, @tanstack/react-virtual, react-hook-form, zustand, embla, @floating-ui/react, @dnd-kit/*, framer-motion, sonner wired & built |
| `ASSET-V7-01` | Mapa visual V7 | Inventario y mapeo de 553 familias catalogadas, 4 renderizadores Canvas V6 y registro de emojis sin IDs inventados | verificado automáticamente | All 4 Canvas V6 layouts + SHA-256 verified via v7Assets.test.ts; 74/74 canvas+community+musicSession tests pass |
| `COMM-01` | 11. OBEY Community | Módulo separado para servidor oficial con paneles persistentes idempotentes (Inicio, OBEY SYSTEM, MUSIC STAGE, SUPPORT, COMMUNITY, UPDATES, DEVELOPMENT, STAFF, VOZ) | en ejecución | 9 official zones + idempotent panel upsert/restore implemented and verified (community.test.ts 5/5); awaits staging guild/channel IDs |
