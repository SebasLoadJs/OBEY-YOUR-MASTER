# OBEY V7 — Matriz de Requisitos

> Generado: 2026-11-19T17:54:43Z  
> HEAD: `d29ff0793f102a1326255b4b6ed70f9aa8caa620` (master)

---

## Resumen

| Estado                       | Cantidad |
| ---------------------------- | -------- |
| `verificado automáticamente` | 9        |
| `implementado sin probar`    | 4        |
| `en ejecución`               | 8        |
| `pendiente`                  | 26       |
| `bloqueado`                  | 0        |
| `no aplica justificado`      | 0        |
| `descartado aprobado`        | 0        |
| **Total**                    | **47**   |

---

## F0 — Inventario

| ID    | Requisito                     | Estado                       | Evidencia                                                                                                                                | Bloqueador | Próxima acción                                                           |
| ----- | ----------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------ |
| F0-01 | Inventario y fijación commits | `verificado automáticamente` | docs/implementation/inventory.json existe. 120 comandos, 59 modelos, 55 repos, 59 rutas API, 45 eventos, 10 jobs, 59 features dashboard. | —          | Mantener actualizado al añadir módulos nuevos                            |
| F0-02 | Backup y restauración         | `pendiente`                  | —                                                                                                                                        | —          | Implementar y verificar procedimiento de backup/restauración en staging  |
| F0-03 | Catálogo activos V6 e idiomas | `verificado automáticamente` | assets-manifest.json existe (11 ítems SHA-256). tests/lib/canvas/v7Assets.test.ts y dashboard/src/i18n/locales.test.ts existen.          | —          | Ampliar manifest para Adicionales, G, GIF, fonts, INTEGRACION_TESTIFY_V7 |

---

## F1 — Línea base

| ID    | Requisito                     | Estado                       | Evidencia                                                                                                                                                 | Bloqueador | Próxima acción                                                |
| ----- | ----------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------- |
| F1-01 | Importar Testify con créditos | `verificado automáticamente` | package.json declara obey@2.4.4. THIRD_PARTY_NOTICES.md existe. MIT preservado.                                                                           | —          | Mantener atribución al actualizar dependencias                |
| F1-02 | Línea base Node 24 y build    | `verificado automáticamente` | Node v24.22.3 vía nvm: typecheck exit 0, build exit 0 (verify:bundle OK), npm test 595 suites / 4347 tests exit 0. Ver docs/verification/F1-02-node24.md. | —          | Mantener Node 24 vía nvm (.nvmrc=24) en CI y entornos locales |
| F1-03 | Arranque Discord de prueba    | `verificado automáticamente` | src/index.ts y dist/index.js existen. Live daemon en 127.0.0.1:3002 (7 guilds, 99 comandos, /api/health ok).                                              | —          | Validar paridad de dos guilds en staging                      |

---

## F2 — Arquitectura OBEY

| ID    | Requisito                        | Estado                       | Evidencia                                                                                                                                    | Bloqueador | Próxima acción                                                         |
| ----- | -------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------- |
| F2-01 | Marca, idioma y tema OBEY        | `implementado sin probar`    | src/config/theme.ts: author "OBEY", colores #be123c, emojis obey_* con IDs de aplicación. Commit 13067618 confirma migración.                | —          | Verificar fallbacks de idioma y activos locales en staging             |
| F2-02 | Registro modular y defineCommand | `verificado automáticamente` | src/core/command.ts existe, exporta defineCommand/CommandInput. Build y tests/core/conventions.test.ts + tests/core/loader.test.ts pasan.    | —          | Ninguna — base arquitectural verificada automáticamente en cada build  |
| F2-03 | Workspaces pnpm/Turborepo        | `pendiente`                  | —                                                                                                                                            | —          | Evaluar migración npm workspaces → pnpm/Turborepo; documentar decisión |
| F2-04 | Discord UI Components V2         | `implementado sin probar`    | src/lib/discord/containers.util.ts existe con helpers container, containerMessage, sectionWithButton. Build pasa. Sin tests de snapshot aún. | —          | Añadir tests de snapshot para payloads V2 y verificar con staging      |

---

## F3 — Módulos de servidor

| ID    | Requisito                                     | Estado         | Evidencia                                                                                                                     | Bloqueador | Próxima acción                                            |
| ----- | --------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------- |
| F3-01 | Mapeo schemas y dry-run                       | `pendiente`    | —                                                                                                                             | —          | Mapear schemas existentes y ejecutar dry-run de migración |
| F3-02 | Moderación, apelaciones y logs                | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-02                             |
| F3-03 | AutoMod, seguridad y roles                    | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-03                             |
| F3-04 | Tickets y modmail                             | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-04                             |
| F3-05 | Economía, niveles y perfiles                  | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-05                             |
| F3-06 | Bienvenida, despedida y Canvas                | `en ejecución` | src/lib/canvas/templates.util.ts y welcomeCard.util.ts existen. GreetingPreview.tsx verificado. WelcomePage.test.tsx (25/25). | —          | Verificar paridad farewell/profile en staging             |
| F3-07 | Roles, voz, invites, giveaways, cumpleaños    | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-07                             |
| F3-08 | Anime, colecciones, juegos y sistemas propios | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-08                             |
| F3-09 | Builder, notificaciones, sticky y plantillas  | `pendiente`    | —                                                                                                                             | —          | Implementar y verificar F3-09                             |

---

## F4 — Sistema de audio NyxLink

| ID    | Requisito                         | Estado                    | Evidencia                                                                                                                                                                                                                    | Bloqueador | Próxima acción                                                                   |
| ----- | --------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------- |
| F4-01 | Desactivar audio Testify          | `implementado sin probar` | src/lib/music/ no contiene ficheros legacy @discordjs/voice. musicEngine.util.ts importa desde 'nyxlink'. Commits eae1827c/810118ba/896128c1 implementan NyxLink nativo.                                                     | —          | Verificar en staging que no quedan dependencias activas; confirmar en dos guilds |
| F4-02 | Adaptador NyxLink                 | `en ejecución`            | src/lib/music/musicNodes.util.ts (Manager, Connectors) y musicEngine.util.ts (Manager, Player, Track desde nyxlink) existen. musicSession.test.ts pasa. (Fichero renombrado de nyxlinkManager.util.ts a musicNodes.util.ts.) | —          | Verificar failover de dos nodos; retirar @discordjs/voice del package.json       |
| F4-03 | Failover y recuperación           | `pendiente`               | —                                                                                                                                                                                                                            | —          | Implementar y verificar F4-03                                                    |
| F4-04 | Catálogo y búsqueda               | `pendiente`               | —                                                                                                                                                                                                                            | —          | Implementar y verificar F4-04                                                    |
| F4-05 | Biblioteca, favoritos e historial | `pendiente`               | —                                                                                                                                                                                                                            | —          | Implementar y verificar F4-05                                                    |
| F4-06 | Letras, filtros y autoplay        | `pendiente`               | —                                                                                                                                                                                                                            | —          | Implementar y verificar F4-06                                                    |

---

## F5 — API y tiempo real

| ID    | Requisito                         | Estado                    | Evidencia                                                                                                                                                       | Bloqueador | Próxima acción                                                    |
| ----- | --------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------- |
| F5-01 | Hono y OAuth                      | `implementado sin probar` | src/api/oauth.ts existe. src/api/routes/auth.ts existe. Commit 94544bd6 añadió DISCORD_REDIRECT_URI y /auth/callback legacy. tests/api/authRoutes.test.ts pasa. | —          | Verificar CSRF/IDOR en staging con usuarios reales                |
| F5-02 | Socket.IO y revisión de estado    | `en ejecución`            | src/api/musicSocket.ts existe. docs/verification/F5-02-socket.md existe (24 tests API + 3 MusicPage tests).                                                     | —          | Verificación WebSocket en navegador real y staging con dos guilds |
| F5-03 | Rutas de módulos y compatibilidad | `pendiente`               | —                                                                                                                                                               | —          | Implementar y verificar F5-03                                     |

---

## F6 — Dashboard

| ID    | Requisito                    | Estado                       | Evidencia                                                                                                                                                                                                                                                                                                                              | Bloqueador                                                              | Próxima acción                                                      |
| ----- | ---------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| F6-01 | Next.js layouts y navegación | `en ejecución`               | dashboard/src/app/ existe con AppShell.tsx, RequireAuth.tsx, RequireGuild.tsx. Commit d60235f8 añadió frontend App Router. Dashboard usa Vite (no Next.js).                                                                                                                                                                            | El dashboard usa Vite, no Next.js — criterio requiere decisión de stack | Decidir migración a Next.js o adaptar criterio al stack Vite actual |
| F6-02 | Design system y componentes  | `verificado automáticamente` | Todas las librerías del catálogo V7 conectadas, incluidos @tanstack/react-virtual (DirectoryTab) y @floating-ui/react (Tooltip). Tokens y accesibilidad cubiertos por tests de radius, spacing, contrast, accentText y axe; build y suite completa pasan. WaveSurfer/Konva/Three/Tiptap no adoptados: ningún requisito V7 los consume. | —                                                                       | Reevaluar si un requisito futuro los necesita                       |
| F6-03 | Dashboard administrativo     | `pendiente`                  | —                                                                                                                                                                                                                                                                                                                                      | —                                                                       | Implementar y verificar F6-03                                       |
| F6-04 | Páginas públicas y docs      | `pendiente`                  | —                                                                                                                                                                                                                                                                                                                                      | —                                                                       | Implementar y verificar F6-04                                       |

---

## F7 — Music Studio

| ID    | Requisito                              | Estado         | Evidencia                                                                                                                        | Bloqueador | Próxima acción                                   |
| ----- | -------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------ |
| F7-01 | Music Studio y controles               | `en ejecución` | dashboard/src/features/music/LivePlayerCard.tsx existe. dashboard/src/app/AppShell.tsx existe. MusicPage.test.tsx (13/13 pasan). | —          | Pruebas de voz en vivo con dos guilds            |
| F7-02 | Cola y menús contextuales              | `en ejecución` | dashboard/src/features/music/components/QueueView.tsx existe. Cola sortable con dnd-kit construida y build pasa.                 | —          | Verificar drag/drop con teclado y conflictos E2E |
| F7-03 | Catálogo, biblioteca y recomendaciones | `pendiente`    | —                                                                                                                                | —          | Implementar y verificar F7-03                    |
| F7-04 | Letras y portada                       | `pendiente`    | —                                                                                                                                | —          | Implementar y verificar F7-04                    |

---

## F8 — Comunidad

| ID    | Requisito                           | Estado         | Evidencia                                                                                                                                            | Bloqueador | Próxima acción                                          |
| ----- | ----------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------- |
| F8-01 | Comunidad y colecciones web         | `en ejecución` | src/lib/community/community.util.ts existe. tests/lib/community/community.test.ts existe. Commit d29ff079 integra web libraries y community service. | —          | Verificar permisos y datos reales con guilds de staging |
| F8-02 | Card Studio y Canvas                | `pendiente`    | —                                                                                                                                                    | —          | Implementar y verificar F8-02                           |
| F8-03 | Estadísticas, summary y taste match | `pendiente`    | —                                                                                                                                                    | —          | Implementar y verificar F8-03                           |

---

## F9 — Discord Activity

| ID    | Requisito                                  | Estado      | Evidencia | Bloqueador | Próxima acción                |
| ----- | ------------------------------------------ | ----------- | --------- | ---------- | ----------------------------- |
| F9-01 | Discord Activity y salas                   | `pendiente` | —         | —          | Implementar y verificar F9-01 |
| F9-02 | Audio web, visualizador y quiz autorizados | `pendiente` | —         | —          | Implementar y verificar F9-02 |

---

## F10 — Lanzamiento

| ID     | Requisito                          | Estado      | Evidencia | Bloqueador | Próxima acción                 |
| ------ | ---------------------------------- | ----------- | --------- | ---------- | ------------------------------ |
| F10-01 | CI, E2E y accesibilidad            | `pendiente` | —         | —          | Implementar y verificar F10-01 |
| F10-02 | Infra, backup, rollback            | `pendiente` | —         | —          | Implementar y verificar F10-02 |
| F10-03 | Aceptación y transición autorizada | `pendiente` | —         | —          | Implementar y verificar F10-03 |

---

## DEP-WEB-01 — Dependencias Web V7

| ID         | Requisito                 | Estado                       | Evidencia                                                                                                                                                                                                               | Bloqueador | Próxima acción                                                          |
| ---------- | ------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------- |
| DEP-WEB-01 | Cobertura catálogo web V7 | `verificado automáticamente` | 35 dependencias V7 clasificadas. cmdk, vaul, recharts, @tanstack/react-table, @tanstack/react-virtual, react-hook-form, zustand, embla, @floating-ui/react, @dnd-kit/*, framer-motion, sonner conectados y construidos. | —          | Documentar disposición de opcionales (WaveSurfer, Konva, Three, Tiptap) |

---

## ASSET-V7-01 — Activos V7

| ID          | Requisito                       | Estado                       | Evidencia                                                                                                                                                                                          | Bloqueador | Próxima acción                                                                    |
| ----------- | ------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------- |
| ASSET-V7-01 | Inventario y mapeo 553 familias | `verificado automáticamente` | 4 layouts Canvas V6 + SHA-256 verificados en v7Assets.test.ts. assets-manifest.json existe (11 ítems). assets/obey-v7/ contiene AB_Produccion, Adicionales, G, GIF, INTEGRACION_TESTIFY_V7, fonts. | —          | Cotejar emojis runtime con autorización; ampliar manifest a todos los directorios |

---

## COMM-01 — OBEY Community

| ID      | Requisito                                        | Estado         | Evidencia                                                                                                                                                               | Bloqueador                                           | Próxima acción                                         |
| ------- | ------------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| COMM-01 | Módulo servidor oficial con paneles idempotentes | `en ejecución` | src/lib/community/community.util.ts existe. tests/lib/community/community.test.ts existe. 9 zonas oficiales + upsert/restore idempotente (community.test.ts 5/5 pasan). | Requiere IDs de guild/canales de staging autorizados | Diseñar contrato de configuración para guild de prueba |
