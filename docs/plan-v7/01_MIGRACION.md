# 01 · Inventario, paridad y estrategia de migración

## 1. Estado observado del repositorio

| Sistema           | OBEY actual                                             | Testify v2.4.4                                             |
| ----------------- | ------------------------------------------------------- | ---------------------------------------------------------- |
| Runtime           | JavaScript, discord.js ^14.18.0, Node >=22.23.4         | TypeScript, discord.js 14.28.1, Node >=24.11.0             |
| Entrada           | `index.js`, `bot/runtime`, `commands`, `slashCommands`  | `src/index.ts`, `src/core`, `src/commands`                 |
| Frontend          | `frontend/`, Next ^15.5.12, React ^19.1.0, Tailwind 4   | `dashboard/`, React 19, Vite 8, React Router 7, Tailwind 4 |
| API               | Express 4, `api/routes/`, Socket.IO                     | Hono 4, `src/api/routes`, `@hono/node-server`              |
| Datos             | Mongoose 8.24.9, `database/schemas`                     | Mongoose 8.24.8, `src/database/models` y repositorios      |
| Música            | NyxLink 0.1.0-dev.2, servicios y catálogo propios       | Motor musical diferente; no sustituir el de OBEY           |
| Trabajo asíncrono | BullMQ declarado                                        | Revisar integración, no asumir equivalencia                |
| Logs              | Consola presente                                        | Pino, Pino Pretty                                          |
| Tests             | Node test; tres archivos en `test/` en árbol consultado | Jest, 462 rutas de test detectadas                         |

La presencia de una dependencia, archivo o ruta no demuestra que una función esté estable en producción. Generar catálogo mediante el registro real, no con cifras de ROADMAP históricas.

## 2. Inicio de migración: Testify como host decidido

En un checkout separado del mismo repositorio o entorno local de trabajo, preservar el historial de OBEY y fijar los commits del README. Importar Testify v2.4.4 con su aviso MIT y sus lockfiles; no sustituir master ni registrar comandos de producción. Confirmar Node 24, compilación, binarios nativos y configuración de una aplicación Discord de prueba con Mongo separado. Ejecutar sus tests antes de editar. No ejecutar dos instancias con el mismo token.

Desactivar el motor musical de Testify mediante sus mecanismos de feature flags donde proceda, verificar que comandos, botones, listeners y API musicales anteriores no permanezcan activos, e integrar NyxLink por un adaptador. Incorporar el frontend Next de OBEY gradualmente sobre Hono. Probar moderación, configuración y música como primeros recorridos integrados. No es una elección de base: Testify es el fundamento aprobado; si una integración falla, corregirla, documentar el bloqueo y mantener producción anterior sin modificar. No retirar un módulo anterior hasta superar paridad.

## 3. Mapa de capacidades (candidatos, no paridad validada)

| Módulo                             | OBEY: fuente                                                                        | Testify: fuente                                                                          | Decisión inicial                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Música y cola                      | `services/music/`, `api/routes/music.js`, `frontend/components/music/`              | `src/lib/music/`, `src/commands/music/`                                                  | Conservar OBEY; importar ideas UI y tests adaptados, no su motor                        |
| Biblioteca e historial             | `LikedSongsSchema`, `MusicHistorySchema`, `MusicPlaylistSchema`, `TrackStatsSchema` | Revisar cobertura                                                                        | Conservar y ampliar contratos                                                           |
| Moderación                         | `services/moderation`, `ModerationSchema`, `ModerationCounterSchema`, `NotesSchema` | `src/commands/moderation`, `src/lib/moderation`, `modCase.schema.ts`, `appeal.schema.ts` | Adoptar Testify; preservar IDs y casos, integrar apelaciones si faltan                  |
| AutoMod/seguridad                  | `bot/features/anti_nuke.js`, `antispam.js`, `antilinks.js`, `BlacklistSchema`       | `antiLink`, `raid`, verificación y acciones AutoMod                                      | Conservar capacidades más fuertes tras pruebas; no reducir protección                   |
| Tickets                            | `services/tickets`, `TicketSchema`, `api/routes/tickets.js`                         | `src/commands/tickets`, `tickets.schema.ts`                                              | Adaptar flujos y transcripciones sin perder tickets abiertos                            |
| Economía                           | `services/economy`, `EconomySchema`                                                 | `src/commands/economy`, `economy.schema.ts`, repositorios                                | Adaptar lógica; preservar saldos, moneda, inventario y reglas                           |
| Casino y minijuegos                | `commands/MiniGames`, `services/games`                                              | `src/commands/casino`, `games`, esquemas correspondientes                                | Opcional, moneda virtual no convertible; revisar reglas y controles                     |
| Niveles                            | `RankingSchema`, `slashCommands/Rank`                                               | `levelling.schema.ts`, `src/commands/levelling`                                          | Conservar XP y rangos, evaluar motor                                                    |
| Perfil                             | `UserProfileSchema`, `services/cards`                                               | `profile.schema.ts`, renderizadores                                                      | Conservar Canvas V6, adaptar preferencias y datos                                       |
| Bienvenida/despedida               | `services/welcome`, `api/routes/welcome.js`                                         | `welcome.schema.ts`, `goodbye.schema.ts`, `src/lib/welcome`                              | Conservar Canvas aprobados; reutilizar configuración si aporta paridad                  |
| Roles, J2C, invitaciones           | `JTCSchema`, `InviteSchema`, `bot/features/`                                        | `roleMenu`, `autoRole`, `tempVoice`, `invite`                                            | Comparar permisos y estados antes de adoptar                                            |
| Giveaways, cumpleaños              | `GiveawaySchema`, `BirthdaySchema`                                                  | `giveaway.schema.ts`, `birthday.schema.ts`                                               | Evitar jobs duplicados y anuncios repetidos                                             |
| Logs y auditoría                   | `services/logs`, `api/routes/logs.js`                                               | `auditLog`, `logHistory`, `dashboardAudit`                                               | Mantener diseño propio; mejorar trazabilidad                                            |
| Configuración                      | `GuildSchema`, `api/routes/config.js`                                               | `botSettings`, `prefix`, `commandToggles`                                                | Un contrato por módulo y migración de settings                                          |
| Colecciones/anime                  | `slashCommands/Anime`, `services/games`                                             | Inspeccionar capacidades reales                                                          | OBEY propio; YueBot/Mudae como referencias, no incorporar AGPL sin aceptar obligaciones |
| Builder del servidor               | `api/routes/builder.js`, `Architect*Schema`                                         | No equiparado                                                                            | Conservar sin renombrar sus contratos públicos                                          |
| Notificaciones, plantillas, sticky | `services/templates`, `services/sticky`, `services/jobs`, `social_log`              | `notice`, `scheduledMessage`, `sticky`, `reminder`                                       | Evaluar reemplazo por funcionalidad, no por nombre                                      |
| Web pública, comandos y estado     | `frontend/app/commands`, `status`, `leaderboard`, `design`                          | Dashboard y documentación                                                                | Mantener Next; portar funcionalidad y no rutas internas ciegamente                      |

Para cada fila, inventariar comando slash/prefix, botones, eventos, jobs, API, pantalla, modelo, índices, dependencias, licencia y activos. Marcar cada capacidad `verificada`, `falla`, `parcial`, `sin prueba`, `deprecada aprobada`. No retirar funcionalidades sin aprobación.

## 4. Protección de datos

1. Crear backup cifrado de MongoDB y verificar restauración en staging. Guardar versión de configuración de nodos, roles, assets y secretos fuera de Git. Registrar inventario de colecciones e índices, conteos, muestras anonimizadas y agregados de saldos/XP.
2. Leer ambos esquemas e índices. Compartir Mongoose no implica compatibilidad. Diseñar mapeos explícitos: snowflakes como strings; IDs de caso por guild; tiempo en UTC; moneda con unidades y precisión originales; estados de tickets/roles/temporales; versiones de esquema.
3. Scripts de migración `--dry-run` por defecto, batch acotado, checkpoint, idempotencia y reporte de conflictos. Usar staging o colecciones sombra. No usar `db:wipe`, reset ni borrado de documentos de producción. No registrar datos privados ni tokens.
4. Durante transición, elegir un único escritor por capacidad. Si hay lecturas sombra, no ejecutar efectos externos (ban, DM, jobs, cobros virtuales). Mantener alias y claves Discord anteriores cuando sea posible.
5. Gate de paridad: conteos y agregados coinciden o diferencias justificadas; saldos/XP/casos/tickets preservados; pruebas en dos guilds; plan de reversión probado. Rollback de código no revierte automáticamente sanciones o mensajes enviados: evitar ejecuciones dobles y usar bitácora de operaciones.

## 5. Licencias y marca

Testify LICENSE MIT en la revisión fijada. Mantener aviso completo de Kkermit, aviso de Tomato6966 y otros avisos existentes. Verificar cada fuente y activo (incluido Wild Joker, fuentes, música, iconos, imágenes de marcas y recursos V6); la licencia de código no concede marcas ni personajes. Mantener registro `source`, commit, licencia y modificaciones por archivo importado. No copiar el código privado de Beatra ni material protegido de competidores. Si hay componentes AGPL, no incorporarlos a la base privada sin evaluar obligaciones/licencia alternativa.
