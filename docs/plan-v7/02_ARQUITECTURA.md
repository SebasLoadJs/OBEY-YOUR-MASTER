# 02 · Arquitectura objetivo y nombres

## 1. Principios

Monolito modular primero, procesos separados cuando aporten aislamiento real. Un caso de uso compartido por slash/prefix/botón/web, no un servicio duplicado por superficie. No cambiar el nombre de módulos públicos actuales por estética; preservar aliases, IDs de interacción y rutas mediante adaptadores. Mantener el nombre visible OBEY. Un único dueño de cada estado.

```text
OBEY-YOUR-MASTER/
├── apps/
│   ├── bot/                 # Gateway y adaptadores Discord
│   │   └── src/
│   │       ├── bootstrap/
│   │       ├── client/ObeyClient.ts
│   │       ├── core/
│   │       │   ├── command.ts
│   │       │   ├── command-registry.ts
│   │       │   ├── module-registry.ts
│   │       │   ├── interaction-router.ts
│   │       │   └── errors.ts
│   │       ├── pipeline/
│   │       ├── cluster/
│   │       └── modules/
│   ├── api/                 # Hono, OAuth, HTTP, Socket.IO
│   ├── web/                 # Next.js existente, migración de ubicación al final
│   ├── worker/              # BullMQ, tareas durables
│   └── activity/            # Opcional, después de validar SDK de Discord
├── packages/
│   ├── domain/              # Casos de uso independientes de Discord/HTTP
│   ├── contracts/           # Zod, tipos, eventos y errores públicos
│   ├── database/            # Mongoose, índices, repositorios, migraciones
│   ├── music-core/          # Adaptador NyxLink; no otro reproductor
│   ├── discord-ui/          # V2, embeds, emojis, botones y layouts
│   ├── design-system/       # Tokens, componentes y movimiento web
│   ├── canvas/              # Renderizadores y composición
│   ├── localization/      # Recursos existentes y nuevos idiomas
│   ├── configuration/     # Entorno validado, flags
│   └── observability/      # Logger y métricas
├── assets/                 # Fuentes y catálogos originales versionados
├── docs/                   # ADR, guías, inventarios, reportes
├── scripts/                # migración, validación y operación
├── tests/                  # integración, e2e y fixtures
└── deploy/                 # Docker, proxy, health, rollback
```

Esta es la estructura final, no una obligación de mover todo en el primer cambio. Mantener el layout de Testify mientras su cargador y tests dependan de él; incorporar `frontend/` y los servicios OBEY necesarios como código de transición. Migrar workspaces con pnpm/Turborepo después de fijar versiones y validar scripts existentes.

## 2. Módulo vertical

```text
apps/bot/src/modules/moderation/
├── moderation.module.ts
├── commands/
│   ├── ban.command.ts
│   ├── warn.command.ts
│   └── cases.command.ts
├── events/member-update.event.ts
├── interactions/appeal.button.ts
├── views/case.view.ts
└── moderation.permissions.ts
packages/domain/src/moderation/
├── ban-member.use-case.ts
├── create-warning.use-case.ts
├── moderation.service.ts
├── moderation.repository.ts  # interfaz
└── moderation.types.ts
packages/database/src/moderation/
├── moderation-case.schema.ts
└── mongoose-moderation.repository.ts
apps/api/src/modules/moderation/moderation.routes.ts
```

Módulos: music, moderation, automod, security, tickets, logging, economy, leveling, profile, welcome, roles, voice, invites, giveaways, birthdays, games, anime, collections, suggestions, notifications, custom-commands, server-builder, cards, owner, settings. Es una taxonomía interna propuesta: mapear a nombres actuales antes de mover. Solo crear carpetas que tengan implementación real.

### Registro y pipeline

Inspiración Testify: `defineCommand` con permisos, opciones, aliases, guildOnly y una función `run`. El loader real busca `commands/*/*.command.{js,ts}`: antes de mover a módulos, adaptar y probar el registro, o conservar layout compatible. Inspiración Rostra: contrato modular explícito con comandos, eventos, componentes, jobs e idiomas. Evitar glob global y registros duplicados cuando se introduzca el manifiesto modular.

```ts
interface BotModule {
	id: string;
	commands: readonly CommandDefinition[];
	events?: readonly EventDefinition[];
	interactions?: readonly InteractionDefinition[];
	jobs?: readonly JobDefinition[];
	dependsOn?: readonly string[];
}
```

Orden: validar manifiesto y dependencias → cargar módulos → validar IDs únicos → registrar handlers → sincronizar catálogo de comandos de prueba → aceptar tráfico. Pipeline: contexto → ack/defer → guild/member/voice → permisos del usuario y bot → cooldown → validación → caso de uso → respuesta → métricas. Jobs pasan por permiso/contexto de sistema y deduplicación. No registrar comandos globales desde cada shard.

## 3. Nomenclatura

JavaScript y TypeScript son válidos. Los ejemplos usan `.ts` y `.tsx`, pero el sufijo equivalente `.js`/`.jsx` es aceptable. No agregar otro lenguaje de aplicación.

| Tipo                 | Convención             | Ejemplo                                 |
| -------------------- | ---------------------- | --------------------------------------- |
| Archivo de comando   | kebab-case + sufijo    | `now-playing.command.ts`                |
| Eventos              | kebab-case + sufijo    | `track-start.event.ts`                  |
| Interacción          | responsabilidad + tipo | `playback.button.ts`, `filters.menu.ts` |
| Caso de uso          | verbo + objeto         | `add-track.use-case.ts`                 |
| Servicio             | nombre funcional       | `metadata.service.ts`                   |
| Manager (clase real) | PascalCase             | `NodeManager.ts`, `SessionManager.ts`   |
| Repositorio          | nombre de agregado     | `playlist.repository.ts`                |
| Modelo               | nombre de entidad      | `music-session.schema.ts`               |
| Vista / Canvas       | nombre de resultado    | `player.view.ts`, `profile.canvas.ts`   |
| Contrato / tipos     | nombre de dominio      | `music.contract.ts`, `music.types.ts`   |
| Componentes React    | PascalCase             | `QueuePanel.tsx`, `TrackMenu.tsx`       |
| Hooks                | camelCase              | `usePlayerSession.ts`                   |
| Estado               | kebab-case             | `player.store.ts`                       |
| Prueba               | mismo archivo + test   | `playback.service.test.ts`              |

Usar `Logger`, `NodeManager`, `QueueManager` solo si aportan responsabilidad real; no duplicar managers de NyxLink. `index.ts` para exportaciones, no megacomandos. No `bot.js`, `helpers.ts`, `functions.ts`, `handler.ts` genéricos, ni `.util.ts` para servicios. Conservar filenames históricos mientras haya imports dependientes; mover junto a tests.

## 4. Hono y tiempo real

**Estado de la nueva base (2026-11-18):** Socket.IO 4.8.4 comparte el servidor HTTP de Hono en `/socket.io` y acepta únicamente el transporte WebSocket. El navegador envía `guildId` y el token CSRF durante el handshake. Antes de entrar en la sala `music:<guildId>`, el servidor comprueba la sesión y el acceso mediante `POST /api/guilds/:guildId/music/player/socket-authorize`, que pasa por los middlewares de CSRF, blacklist, módulo activo y permisos de guild. Las emisiones `music:state` y `music:tick` llevan el contrato compartido `MusicPlayerSnapshot`/`MusicPlayerTick`. Cada reconexión recibe el snapshot actual y cada conexión revalida su acceso cada 30 segundos. Los controles continúan en `POST /api/guilds/:guildId/music/player/action`. Esta implementación está en verificación; no sustituye las pruebas reales de Discord y navegador.

Usar Hono de Testify como backend objetivo desde el inicio; mantener Express solo en el OBEY anterior o en un adaptador temporal para rutas aún no migradas. Migrar autenticación y autorización de servidor antes de rutas sensibles. Hono no es servidor de audio ni ejecuta un cliente Discord remoto por sí solo. API separada y bot pueden hablar por adaptador local inicial o un bus autenticado (Redis/IPC) cuando se separen. Socket.IO se monta en servidor Node compatible; validar integración con el adaptador Hono o conservar servidor realtime separado. No reemplazar Socket.IO por WebSocket crudo sin necesidad.

Propuesta de contratos: `GET /api/v1/guilds/:guildId/player`, `POST /api/v1/guilds/:guildId/player/actions`, `GET /api/v1/catalog/search`, `GET /api/v1/tracks/:id`, `GET /api/v1/artists/:id`, `GET /api/v1/albums/:id`, `GET /api/v1/me/library`, `GET/PATCH /api/v1/guilds/:guildId/settings/:module`. Conservar las rutas actuales hasta que clientes migren. Autenticación OAuth2 Discord con state, sesión segura httpOnly/Secure/SameSite, protección CSRF para mutaciones y chequeo de acceso por guild en cada HTTP y socket join. Rate limit, logs sin secretos, CORS explícito y errores estructurados.

`player:state` contiene guildId, sessionId, revision, snapshot, observedAt; `player:tick` contiene posición, pista/estado asociado y timestamp. Acciones llevan idempotencyKey, expectedRevision y actor autenticado del servidor, no del cuerpo. Si revisión obsoleta, retornar conflicto con snapshot actualizado. Reconexión recupera estado; no confiar en ticks viejos. Autorización de cola/voz y cambios de rol se revalida. Redis para pub/sub/cache; Mongo para datos durables. BullMQ para jobs con IDs estables, retries acotados y dead-letter; no usar pub/sub como persistencia.

## 5. Infraestructura y seguridad

Primero proceso único y staging reproducible. Sharding acorde a límites de Discord y métricas, clustering cuando capacidad lo requiera. Cada shard dueño de guilds, comandos de control enrutados al dueño. NyxLink selecciona nodos; no crear una segunda fuente de verdad. Jobs singleton/leader con fencing o deduplicación. Pino para logs estructurados y Consola como salida humana opcional; nunca duplicar log de cada evento. Alertas, health/readiness, métricas de REST, gateway, audio y cola. Copias restaurables, despliegue canary, secretos rotables, aislamiento por guild/usuario y revisión de dependencias/licencias.
