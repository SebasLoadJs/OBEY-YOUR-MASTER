# OBEY — Plan Maestro V10 | Skills Stack

**Directiva de ejecución para Gemini / agente de programación con acceso al repositorio**  
Fecha de consolidación: 29 de noviembre de 2026 · Estado: plan de ejecución, no certificación de implementación.

## 0. Instrucciones para el agente

Actúa como ingeniero principal de OBEY: desarrolla, audita, prueba, documenta y prepara el producto para producción. Este documento es el contrato de trabajo. Trabaja sobre el repositorio privado `SebasLoadJs/OBEY-YOUR-MASTER`, cuya rama histórica es `master`. Verifica rama, HEAD, permisos, estado del árbol, licencia, documentación e instrucciones locales antes de modificar nada. Si el entorno no tiene acceso al repo, indica el bloqueo y no simules cambios.

- No hagas una reescritura integral. Conserva Testify v2.4.4 como base funcional, Rostra como referencia de organización y OBEY V6/V7 como fuentes de funciones y activos. No conviertas Rostra en una segunda base ni migres a YueBot. Solo JavaScript/TypeScript en el producto.
- Haz cambios pequeños, revisables y coherentes. Inspecciona y arregla el código real, no solo agregues archivos, mocks, documentación o componentes. Revisa conexiones entre capas, registros efectivos, imports, rutas, permisos, errores y flujos completos.
- Antes de implementar, identifica qué existe, qué funciona, qué está incompleto, qué se debe migrar y qué está duplicado. Si una tarea ya cumple, registra evidencia en vez de reescribirla.
- Trabaja autónomamente en tareas reversibles y sin bloquear por decisiones menores; registra supuestos. No borres datos, no fuerces pushes, no publiques releases, no despliegues producción ni efectúes migraciones destructivas sin autorización específica. Conserva el bot anterior hasta aceptación y rollback comprobado.
- No expongas tokens, credenciales, información de usuarios, ni copias de bases reales. No uses tokens de cuentas personales de Discord, self-bots ni evasión de controles de proveedores. Usa APIs y permisos autorizados y respeta licencias.
- No declares una fase completa sin evidencia. Diferencia `PASS`, `FAIL`, `BLOCKED`, `NOT RUN`, `N/A` y `PENDING`. Un build correcto no demuestra funcionamiento de voz, seguridad, persistencia ni escalado.
- Si una prueba externa requiere credenciales o infraestructura inexistente, sigue con tareas independientes y deja el comando de verificación, precondiciones y responsable. No inventes resultados. No esperes un CI remoto para avanzar en tareas independientes, pero no cierres el gate hasta obtener sus resultados.
- Mantén un registro persistente en el repositorio, no dependas de la memoria del chat. Actualízalo al terminar cada lote. Cuando se agote el contexto, otra sesión deberá poder retomar exactamente donde se quedó.

## 1. Objetivo del producto

OBEY es una plataforma multipropósito de Discord con experiencia de producto profesional: administración, comunidad, música y herramientas web integradas. Debe funcionar como un único ecosistema con identidad visual consistente y código mantenible.

| Superficie     | Objetivo                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| OBEY Bot       | Comandos, administración, música, comunidad, tickets, seguridad y utilidades en Discord.             |
| OBEY Web       | Landing, información, instalación, documentación y acceso a la plataforma.                           |
| OBEY Music     | Interfaz de búsqueda y control de reproducción en servidores Discord; no un catálogo musical propio. |
| OBEY Studio    | Cola avanzada, audio DSP compatible, ecualizador, mezcla, visualizadores y herramientas DJ.          |
| OBEY Dashboard | Configuración, permisos, módulos, comandos, logs y gestión por servidor.                             |
| OBEY Community | Niveles, perfiles, roles, economía, sorteos y utilidades de comunidad integradas en bot/web.         |
| OBEY Activity  | Experiencia embebida de Discord, si su API y permisos permiten el flujo validado.                    |
| OBEY Console   | Consola operativa restringida al equipo; no un shell remoto público.                                 |

Fuera de alcance: crear un catálogo musical o un servicio de streaming propio, reemplazar NyxLink por un segundo motor, desarrollar un backend en otro lenguaje, copiar interfaces o activos ajenos sin derechos, implementar monetización no aprobada, rehacer NyxLink/MelodíaAPI dentro de OBEY.

## 2. Contexto y estado conocido

- Repositorio privado: `SebasLoadJs/OBEY-YOUR-MASTER`. Rama histórica: `master`. Auditorías previas registraron HEAD `88b58a44763fe3e23a4c08009eda417c3f61de29` y referencia `680ec0ceefc24bde1b4a5670721d518f9188630f`; son referencias históricas, no HEAD actual verificado.
- Base histórica: Testify 2.4.4 (MIT, comprobar archivos actuales), Node.js >=24.11 según auditoría, Discord.js 14, TypeScript, Hono, React/Vite, Socket.IO, MongoDB/Mongoose, NyxLink en versiones dev históricas, Jest, Pino y npm workspaces. Se observó bot/API en el mismo proceso y web Vite; son puntos a verificar, no una descripción garantizada del estado actual.
- Inventario estático previo: 120 archivos de comandos, 59 modelos, 55 repositorios de datos, 59 rutas, 45 eventos, 10 trabajos y 59 funciones de dashboard. Más de 50 componentes/páginas observados. Estos números no demuestran que estén registrados o sean funcionales.
- Patrimonio visual: OBEY V6 y UI/Components V2; se mencionaron 465 materiales. Localizar, inventariar y comprobar derechos/formatos. No afirmar que todos estén disponibles sin hallarlos.
- Objetivo musical histórico: integrar NyxLink 5.3 cuando se identifique una versión compatible real, con Lavalink y NodeLink, sin inventar nombres de versiones npm ni endpoints. En auditoría antigua hubo dependencias 0.1.0-dev.x y fallback heredado `@discordjs/voice`; verificar y resolver sin dejar doble motor.
- Migración, pruebas reales, staging y aceptación de producción no están certificados. Este documento no modifica ni valida el repositorio.
- Documentos previos útiles si están disponibles: `OBEY_AUDITORIA_BASES_2026-11-20.md`, `03_Plan_completo.md`, `OBEY_V7_DIRECTIVA_MAESTRA_EJECUCION.md`. Consolidar sus requisitos, incluidas las 47 condiciones históricas de aceptación, sin declarar recuperado texto que no se encuentre. Si hay contradicción, mantener las restricciones explícitas y registrar resolución.

## 3. Arquitectura objetivo

Usar un monorepo pnpm/Turborepo con límites sencillos y dependencia explícita. La estructura es objetivo y no obliga a crear paquetes vacíos ni mover todo de golpe. Mantener nombres claros y convenciones del proyecto; no concentrar todo en `bot.js`.

```text
OBEY/
  apps/
    bot/                 # Discord gateway, comandos, botones, menús, eventos
    api/                 # Hono, OAuth, REST, autorización y realtime
    web/                 # Next.js App Router: landing/music/studio/dashboard
    worker/              # BullMQ: trabajos persistentes, tareas programadas
    activity/            # Discord Embedded App, después de validar viabilidad
  packages/
    core/                # lógica de dominio reutilizable
    contracts/           # esquemas runtime y tipos de API/eventos
    database/            # modelos, repositorios, migraciones
    music/               # adaptador NyxLink, capacidades y sesiones
    discord-ui/          # componentes Discord y recursos visuales
    design-system/       # tokens y componentes web compartidos
    canvas/              # tarjetas y gráficos, si el uso lo justifica
    localization/       # idiomas, mensajes y formatos
    configuration/      # esquemas de config por servicio
    observability/      # logs, métricas y trazas
  assets/
  infrastructure/
  scripts/
  tests/
  docs/
```

Principios: handlers delgados; dominio sin dependencia del gateway; repositorios con aislamiento por guild; contratos versionados; validación runtime en límites externos; configuración tipada; permisos centralizados; sin imports circulares; sin un paquete por cada función. Un solo dueño lógico de cada sesión musical, identificado por guild, con persistencia y coordinación donde corresponda. Redis no sustituye MongoDB como almacenamiento durable. Worker idempotente y con reintentos acotados. No asumir que una migración arquitectónica requiere microservicios de infraestructura desde el primer día.

```mermaid
flowchart LR
 D[Discord] <--> B[Bot / shards]
 W[Next.js Web / Activity] <--> A[Hono API + realtime]
 A <--> C[Servicios de dominio]
 B <--> C
 C <--> M[MongoDB]
 C <--> R[Redis / BullMQ]
 R <--> J[Worker]
 B <--> N[Adaptador NyxLink]
 N <--> L[Lavalink]
 N <--> NL[NodeLink]
```

La interfaz de control nunca se conecta directamente a los nodos con sus credenciales. La API envía acciones al propietario de la sesión; valida guild, usuario, permisos y estado de voz. El estado mostrado en bot y web debe reconciliarse con el estado real de la sesión. Diseñar comunicación entre procesos según despliegue y propiedad de shards; no depender de memoria compartida entre procesos.

## 4. Backlog por fases y criterios de salida

Dependencias: F00 → F01 → F02; F03/F04 después de la base de datos/config; F05 y F06 pueden avanzar por módulos independientes; F07/F08 dependen de contratos y auth; F09 depende de música; F10 depende de flujos web estabilizados; F11/F12 son transversales; F13 es el gate de release. Las pruebas se hacen desde F00, no únicamente al final.

### F00 — Auditoría, recuperación y baseline (OB-001 a OB-008)

- [ ] OB-001: comprobar acceso, Git status, HEAD, ramas, historial, lockfiles, licencia, instrucciones y entorno; no sobrescribir cambios ajenos. Crear rama de trabajo desde la base correcta sin modificar `master` directamente.
- [ ] OB-002: inventariar módulos, comandos, eventos, componentes, rutas, modelos, jobs, dependencias y activos, con ubicación y estado real de registro.
- [ ] OB-003: localizar planes y recursos anteriores; reconciliar OBEY V6–V8, lista de funciones y requisitos históricos. Marcar lo que no se pudo recuperar.
- [ ] OB-004: instalar con el gestor actual y lockfile existente; ejecutar scripts reales de typecheck, lint, build y test; registrar errores reproducibles y entorno.
- [ ] OB-005: auditar secretos, dependencias, licencias, límites Discord, autenticación, permisos, aislamiento de guild, migraciones y deuda técnica; clasificar severidad.
- [ ] OB-006: comparar Rostra/Testify y referencias Beatra, Kennyy, Rythm, Spotify y otros bots útiles con sus repos/docs públicos cuando estén disponibles. Extraer patrones, no copiar código/diseño sin licencia.
- [ ] OB-007: inventariar datos y preparar respaldo, restauración de prueba y rollback antes de tocar esquemas.
- [ ] OB-008: crear matriz de cobertura de capacidades, baseline funcional y backlog de defectos priorizados.

**Gate:** baseline reproducible o bloqueos específicos, mapa de código y datos, inventario y roadmap basado en evidencia. Ningún error existente se oculta desactivando pruebas.

### F01 — Monorepo, organización y calidad (OB-009 a OB-015)

- [ ] OB-009: migrar de npm workspaces a pnpm de forma controlada; un lockfile definitivo, versión de gestor fijada, sin referencias rotas ni artefactos antiguos innecesarios.
- [ ] OB-010: incorporar Turborepo para build, lint, typecheck y test; verificar grafo, outputs y dependencias de tareas.
- [ ] OB-011: separar gradualmente bot, API, web y worker conservando funcionalidad; evitar módulos vacíos y abstracciones especulativas.
- [ ] OB-012: reemplazar nombres de paquetes `@testify/*` por namespace OBEY donde corresponda, sin quitar avisos de licencia ni créditos.
- [ ] OB-013: configurar TypeScript estricto, lint/format coherentes, imports y contratos; eliminar duplicación demostrada, no borrar funciones por desconocimiento.
- [ ] OB-014: configurar entorno validado por aplicación, `.env.example` sin secretos, scripts de desarrollo y arranque claros.
- [ ] OB-015: verificar instalación limpia y pipeline desde checkout nuevo; preservar comportamiento anterior durante cada extracción.

**Gate:** build y pruebas baseline sin regresiones introducidas; arranque de servicios de desarrollo reproducible.

### F02 — Datos, migración y confiabilidad (OB-016 a OB-022)

- [ ] OB-016: mapear modelos Testify y OBEY; definir claves guild/user, índices, unicidad, relaciones y retención.
- [ ] OB-017: conservar IDs de Discord, configuraciones, balances, XP, niveles, tickets, roles, sanciones, historial y datos musicales válidos. No convertir Snowflakes a números JS.
- [ ] OB-018: diseñar migración versionada, idempotente y con dry-run; validar conteos y casos límite antes/después.
- [ ] OB-019: ensayar backup/restore y rollback con datos sintéticos o anonimizados; documentar compatibilidad de datos entre releases.
- [ ] OB-020: Redis para caché, locks/leases donde procedan y pub/sub; TTL, invalidación y degradación documentados.
- [ ] OB-021: BullMQ para jobs persistentes con idempotencia, backoff, deduplicación y manejo de errores; límites por guild.
- [ ] OB-022: concurrencia en XP, economía, tickets y configuración; transacciones o actualizaciones atómicas según requisitos reales.

**Gate:** migración ensayada, sin pérdida de datos ni duplicación y restore probado; producción no se migra todavía.

### F03 — Núcleo Discord, comandos y UX (OB-023 a OB-030)

- [ ] OB-023: inventariar slash commands, prefijos heredados, context menus, aliases, subcomandos, autocomplete, botones, select menus y modals. Mantener compatibilidad necesaria y evitar duplicados.
- [ ] OB-024: esquema declarativo de comandos: nombre, categoría, descripción, opciones, permisos, cooldown, contexto, módulo, visibilidad y handler; una fuente de lógica por capacidad.
- [ ] OB-025: pipeline común para validación, permisos usuario/bot, módulos activos, jerarquía, rate limit, errores, locale y respuesta/defer.
- [ ] OB-026: registrar comandos por guild de pruebas primero, comprobar colisiones y cambios antes de registro global; respetar límites actuales de Discord.
- [ ] OB-027: diseñar mensajes de error, éxito, loading, confirmación y ayuda con recursos propios de OBEY. Interacciones con dueño y expiración cuando corresponda.
- [ ] OB-028: catálogo de emojis personalizados, tipografías/estilos y componentes Discord de V6; no usar Unicode genérico como identidad. Fallback textual accesible si faltan permisos/recursos. Tipografía final y selección de emojis deben partir de los assets aprobados, no inventarse.
- [ ] OB-029: revisar comandos owner/dev, limitar por permisos/allowlist, eliminar ejecución arbitraria expuesta y redacción de datos sensibles.
- [ ] OB-030: probar registro, permisos insuficientes, caducidad de interacción, opciones inválidas, errores de API, reintentos y mensajes privados.

**Gate:** matriz comando→registro→handler→servicio→prueba; no hay comandos visibles sin implementación.

### F04 — Moderación, seguridad y administración de comunidad (OB-031 a OB-037)

- [ ] OB-031: moderación: warn, timeout, kick, ban, unban, purge y logs, con jerarquía, permisos, motivo y auditoría; verificar comandos heredados adicionales.
- [ ] OB-032: automod, antispam, antiraid y protecciones existentes; configurar umbrales y excepciones, evitar sanciones erróneas y abuso de permisos.
- [ ] OB-033: bienvenida/despedida, autoroles, reaction/select roles, verificación, sugerencias y canales temporales.
- [ ] OB-034: invitaciones, estadísticas y logs de cambios; respetar límites, privacidad e incertidumbre de atribución.
- [ ] OB-035: tickets, paneles, categorías, asignación, cierre, transcripts y recuperación, con ACL y retención.
- [ ] OB-036: modmail, apelaciones, backups, autorrespuestas y anuncios programados observados en la base; verificar y completar rutas y tareas, no solo UI.
- [ ] OB-037: documentar y probar escenarios de abuso, acciones contra administradores, concurrencia y recuperación.

**Gate:** cada módulo habilitable por servidor, permisos probados y configuración persistente; auditoría de acciones sensibles.

### F05 — Niveles, economía, juegos y utilidades (OB-038 a OB-044)

- [ ] OB-038: niveles/XP, cooldown, recompensas, ranking y perfil; migrar datos existentes, evitar farm artificial y carreras.
- [ ] OB-039: economía virtual, tienda/recompensas/transacciones existentes; operaciones atómicas, saldo no negativo salvo política explícita, logs y límites. No añadir apuestas con dinero real.
- [ ] OB-040: auditar juegos, casino virtual y diversión existentes; conservar capacidades legales y apropiadas, sin dinero real ni evasión de políticas.
- [ ] OB-041: sorteos con persistencia, ganadores, reintentos y reinicio del bot; validación de elegibilidad.
- [ ] OB-042: información, configuración, utilidades, comunidad y comandos de desarrollo según inventario histórico de 14 categorías.
- [ ] OB-043: tarjetas canvas y perfiles, usando recursos OBEY con fallback y límites de render/memoria.
- [ ] OB-044: configurar cada módulo en dashboard cuando su naturaleza lo requiera y probar comandos con datos sintéticos.

**Gate:** balances e historiales coherentes, jobs recuperables y funciones accesibles con permisos correctos.

### F06 — Música profesional con NyxLink (OB-045 a OB-055)

- [ ] OB-045: verificar versión real de NyxLink, contratos, exports, dependencias y compatibilidad de protocolos NodeLink/Lavalink. Registrar versiones fijadas y no publicar NyxLink desde OBEY.
- [ ] OB-046: implementar/refinar un adaptador musical único. Eliminar motor de voz heredado tras demostrar paridad y documentar transición; no mantener `@discordjs/voice` como segundo camino permanente.
- [ ] OB-047: buscar/cargar pistas, URLs y playlists admitidas; normalizar metadatos y errores sin almacenar catálogos propios ni prometer todos los proveedores.
- [ ] OB-048: reproducción, pausa, resume, stop, skip, seek, volumen, cola, shuffle, repeat, autoplay, previous y acciones existentes; comprobar semántica y eventos reales.
- [ ] OB-049: permisos de voz, DJ y controles, canal compartido y políticas de voto si existen; respuestas útiles para pista no disponible o nodo caído.
- [ ] OB-050: persistencia y restauración de sesiones, reanudación cuando sea viable, movimiento/desconexión, recuperación de shard y limpieza de recursos.
- [ ] OB-051: capacidades por nodo/plugin/version detectadas: filtros, EQ, crossfade, AutoMix, metadata y extensiones registradas. No asumir que Lavalink base soporta crossfade/AutoMix. UI deshabilita controles no compatibles y explica motivo.
- [ ] OB-052: failover y selección de nodo según salud/carga/capacidad, regiones EU/US cuando haya infraestructura, sin reproducir simultáneamente en dos nodos.
- [ ] OB-053: metadatos ricos (portadas, artistas, álbum, duración, ISRC, artwork, canvas/motion artwork) solo cuando el proveedor o plugin lo entregue y su uso esté permitido; ausencia de campo no rompe reproducción.
- [ ] OB-054: eventos y snapshot para bot/web/Activity, control de carreras, revisiones de cola, progreso sincronizado, cancelaciones y rate limit.
- [ ] OB-055: probar en guild privada: ambos backends, stop sin autoplay involuntario, seek, volumen, caída/reconexión, failover, playlist, filtros soportados y no soportados. Registrar qué casos necesitan credenciales.

**Gate:** pruebas unitarias y de contrato más pruebas reales de voz en ambos backends; si falta alguno, fase no certificada. No generar audio web propio ni enlaces directos de streaming sin autorización/licencia.

### F07 — API Hono, autenticación y tiempo real (OB-056 a OB-064)

- [ ] OB-056: inventario y migración de endpoints existentes; versionar contratos, schemas y errores, documentar REST/OpenAPI donde corresponda.
- [ ] OB-057: Discord OAuth2 oficial, sesiones seguras, scopes mínimos, CSRF/state, cookies adecuadas, expiración y revocación; secretos solo servidor.
- [ ] OB-058: RBAC por guild, verificar membresía/roles/permisos efectivos en servidor y no confiar en IDs/claims enviados por frontend.
- [ ] OB-059: endpoints de servidor, módulos, comandos, configuración, roles, canales, moderación, tickets y comunidad; validación y paginación.
- [ ] OB-060: endpoints de música: snapshot, búsqueda, queue y acciones; enviar comandos a dueño de sesión con confirmación/error real. No exponer contraseña de nodo.
- [ ] OB-061: Socket.IO autenticado por sesión/guild, rooms autorizadas, resync tras reconexión, eventos versionados, deduplicación y rate limit.
- [ ] OB-062: CORS explícito, límites de request, redacción de logs, auditoría y manejo de errores consistente.
- [ ] OB-063: API tests de rutas felices y negativos: 401/403, guild ajena, datos malformados, permisos cambiantes, abuso, replay donde aplique.
- [ ] OB-064: health/readiness, documentación de endpoints y generación/validación de contratos frontend/backend.

**Gate:** sin acceso cruzado entre guilds ni rutas administrativas sin autorización; API y eventos validados con clientes reales de prueba.

### F08 — Web, identidad y migración del dashboard (OB-065 a OB-074)

- [ ] OB-065: inventariar React/Vite y rutas, funciones y componentes actuales; migrar a Next.js App Router sin perder rutas útiles. Retirar Vite solo cuando haya paridad validada.
- [ ] OB-066: recuperar identidad Wild Joker, recursos V6 y UI/Components V2; auditar los 465 materiales mencionados, licencias, variantes, formatos y duplicados. No inventar logotipo, fuente ni emojis definitivos si faltan los originales.
- [ ] OB-067: design system con tokens de color, tipografía, espaciado, estados, motion, componentes y accesibilidad. shadcn/ui como base, Once UI y referencias React Bits/Magic UI/Aceternity solo si aportan valor y son compatibles. Evitar cinco librerías para lo mismo.
- [ ] OB-068: landing profesional: propuesta de valor, módulos, música, onboarding/invitación, documentación, status y enlaces legales necesarios; contenido real, sin métricas inventadas.
- [ ] OB-069: dashboard: login, selector de servidor, estado instalación/permisos, navegación por módulos, configuración por guild, formularios, guardado y errores.
- [ ] OB-070: pantallas de moderación, tickets, economía, niveles, roles, autorrespuestas, logs, backups y configuraciones; paridad con funciones observadas en Testify.
- [ ] OB-071: TanStack Query para estado remoto y Zustand solo para estado local/UI que lo justifique; evitar duplicar estado del servidor. Manejar loading, empty, offline, error, 403 y cambios concurrentes.
- [ ] OB-072: Motion, Rive o Lottie donde aporten interacción; carga diferida, reduced motion, sin animaciones que impidan usar el dashboard. React Three Fiber/Drei reservados a visualizaciones justificadas.
- [ ] OB-073: responsive móvil/escritorio, teclado, foco, contraste, lectores de pantalla y tamaños táctiles. Capturar pantallas reales y comparar con referencias sin copiar marcas.
- [ ] OB-074: pruebas e2e de navegación, login, selector de guild, permisos, cambio de configuración, logout y errores; verificar cada control conectado a backend.

**Gate:** paridad del dashboard inventariado, sin páginas placeholder ni botones decorativos presentados como funcionales, revisión visual y accesibilidad comprobadas.

### F09 — OBEY Music y Studio (OB-075 a OB-082)

- [ ] OB-075: construir navegación Music, búsqueda, resultados, now playing, cola, historial y estados; datos de proveedor en tiempo real, no catálogo propio.
- [ ] OB-076: mini player persistente, vista ampliada y controles de play/pause/skip/seek/volume/repeat/shuffle; sincronizar con Discord y confirmar acciones desde backend.
- [ ] OB-077: selector de servidor/sesión/canal, estados de voz y autorización; evitar control accidental de otra guild.
- [ ] OB-078: Studio: ecualizador, filtros, presets, crossfade, DJ Mix y AutoMix cuando el motor/nodo lo soporte. Presets versionados; mostrar incompatibilidad sin fingir resultados.
- [ ] OB-079: visualizadores con R3F/Drei o canvas ligero cuando exista una fuente autorizada de datos; no confundir visual animado con análisis real del espectro. Artwork con fallback.
- [ ] OB-080: sincronización bot↔web↔API: snapshots, reconexión, acciones concurrentes, progreso, actualización de cola y pérdida de conexión.
- [ ] OB-081: optimizar streaming de eventos, renders, memoria, assets y experiencia móvil; evitar polling agresivo y autoplay web no autorizado.
- [ ] OB-082: pruebas e2e con sesión real, permisos DJ, controles no soportados y fallo de nodo.

**Gate:** el web player controla música en Discord de verdad. Reproducción de audio directa en navegador no se presume; requiere evaluación técnica, legal y aprobación como alcance separado.

### F10 — Activity, Community y Console (OB-083 a OB-089)

- [ ] OB-083: verificar documentación oficial Discord Embedded App SDK, configuración, OAuth, proxy y restricciones actuales antes de implementar Activity.
- [ ] OB-084: Activity como cliente compartiendo contratos, permisos y sesión; comunicación autorizada, estados de voz y reconexión. Si no es viable, registrar limitación y mantener web funcional.
- [ ] OB-085: Community web: perfiles, rankings, roles, sorteos y economía según permisos y configuración, reutilizando APIs existentes.
- [ ] OB-086: Console interna: estado de servicios, shards, nodos, colas, errores y salud; sin shell arbitrario, secretos ni datos privados sin necesidad.
- [ ] OB-087: operaciones restringidas con autorización explícita, confirmación y auditoría; acciones destructivas fuera de flujo normal.
- [ ] OB-088: tests de seguridad de Activity/Console y aislamiento por guild; probar reconexión y expiración de sesión.
- [ ] OB-089: navegación coherente con el sistema visual y documentación de operación.

**Gate:** experiencia Activity validada en Discord o bloqueo explícito; consola con acceso restringido; Community funcional, no duplicación de lógica.

### F11 — Observabilidad, rendimiento y despliegue (OB-090 a OB-097)

- [ ] OB-090: logs estructurados Pino, salida legible en desarrollo, correlación por request/interaction/job sin secretos ni datos innecesarios.
- [ ] OB-091: OpenTelemetry para métricas/trazas relevantes: latencia, errores, gateway, shards, nodos, colas, conexiones, restauraciones. Exportador configurable, cardinalidad acotada.
- [ ] OB-092: sharding según recomendaciones vigentes Discord y cantidad real de guilds; diseñar propiedad de sesiones, supervisión, backoff y coordinación. No sobredimensionar un VPS sin mediciones.
- [ ] OB-093: Docker/Compose de desarrollo y staging, servicios, volúmenes, healthchecks y shutdown limpio; revisar Podman si ya forma parte del flujo.
- [ ] OB-094: CI para install, lint, typecheck, test, build y smoke; cachés correctas, secretos protegidos y permisos mínimos; no ignorar errores para conseguir verde.
- [ ] OB-095: estrategia de despliegue, backups, restauración, rollback, runbooks y alertas operativas; entornos separados.
- [ ] OB-096: pruebas de carga realistas y presupuesto VPS basado en medición de CPU/RAM/latencia; evitar introducir dependencias costosas sin justificación.
- [ ] OB-097: staging con 24–48 h de observación cuando sea posible, incluyendo recuperación de servicios y jobs. Documentar resultados reales.

**Gate:** despliegue reproducible en staging, observabilidad funcional, restore/rollback probado y estabilidad medida, no simulada.

### F12 — Auditoría integral y experiencia final (OB-098 a OB-105)

- [ ] OB-098: revisión manual de código por módulo: imports, contratos, excepciones, recursos, concurrencia, errores silenciosos, rutas huérfanas, dead code y duplicación.
- [ ] OB-099: reconciliar matriz funcional Testify/OBEY, categorías, comandos, endpoints, páginas, jobs y pruebas; justificar explícitamente deprecaciones.
- [ ] OB-100: escaneo de dependencias, secretos, seguridad y licencias; priorizar vulnerabilidades reales, no actualizar todo ciegamente.
- [ ] OB-101: revisión de UX Discord/web: claridad de copy, iconos propios, estados y flujos, móvil, accesibilidad y permisos. No crear tipografías ni estilos no aprobados como identidad definitiva.
- [ ] OB-102: regression suite: unitarias, integración, contratos, e2e y smoke; repetir casos corregidos y fallos de entorno.
- [ ] OB-103: revisar documentación: instalación, arquitectura, comandos, configuración, integración NyxLink, API, despliegue, contribución y troubleshooting.
- [ ] OB-104: README con identidad OBEY, capturas reales, badges útiles, historial y créditos upstream; conservar MIT/NOTICE y verificar licencias adicionales. No falsificar estadísticas.
- [ ] OB-105: reconciliar los requisitos históricos de aceptación recuperables y la checklist de este plan. No afirmar equivalencia literal con los 47 requisitos antiguos si no se recuperan.

**Gate:** cero defectos críticos/altos abiertos sin mitigación aceptada, sin regresiones conocidas no justificadas y evidencia trazable para todas las funciones declaradas.

### F13 — Release y entrega (OB-106 a OB-110)

- [ ] OB-106: preparar changelog, SemVer según historial real, release candidate y paquete/imagen de staging si corresponde; no fijar versión arbitraria de OBEY.
- [ ] OB-107: revisión de diffs, estado git, archivos sensibles, artefactos, CI y documentación; rama y PR revisables.
- [ ] OB-108: ensayo final de migración y rollback; aceptación de funcionalidades y diseño por propietario, incluyendo recursos pendientes de aprobación.
- [ ] OB-109: obtener autorización explícita antes de merge protegido, publicación, despliegue producción o cambios destructivos; proceder con plan de reversión.
- [ ] OB-110: informe final: funciones completas, pruebas y resultados, fallos/bloqueos, riesgos, decisiones, commits, documentación y backlog residual. Si algo sigue pendiente, no etiquetar release como estable.

**Gate:** candidato reproducible y aceptado; producción solo después de autorización y pruebas requeridas.

## 5. Matrices obligatorias y pruebas

Crear archivos en `docs/execution/` (o adaptar los equivalentes existentes, sin duplicar documentación):

| Archivo                | Contenido mínimo                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `STATUS.md`            | HEAD inicial/actual, fase, tareas, bloqueos, siguiente acción exacta.                 |
| `BACKLOG.md`           | IDs OB-001–110, estado, dependencia, prioridad y evidencia.                           |
| `FEATURE_MATRIX.md`    | Función heredada/objetivo, implementación, comando/API/UI, permisos, prueba, paridad. |
| `COMMANDS.md`          | Categoría, nombre, opciones, handler, permisos, registro, módulo y prueba.            |
| `NODE_CAPABILITIES.md` | Backend/version/plugin, capacidad, evidencia, fallback y limitación.                  |
| `TEST_REPORT.md`       | Comando, ambiente, fecha, commit, exit code, resultado y log redactado.               |
| `DECISIONS.md`         | ADRs: contexto, alternativas, decisión, consecuencias, aprobaciones pendientes.       |
| `MIGRATION.md`         | Esquemas, datos, dry-run, validación, restore y rollback.                             |
| `DESIGN_INVENTORY.md`  | Activos, procedencia, licencia, estado, referencias y aprobaciones.                   |
| `RELEASE_CHECKLIST.md` | Gates, riesgos, autorización, versión y criterios de aceptación.                      |

Ejemplo de registro (ilustrativo, no resultado real):

```text
OB-055 | BLOCKED | requiere nodos autorizados y guild de prueba
Entorno: staging / commit pendiente
Caso: failover NodeLink → Lavalink
Comando: script real identificado al inspeccionar repo
Evidencia: no ejecutado; no afirmar PASS
Siguiente acción: provisionar ambos nodos y ejecutar prueba de voz
```

### Casos mínimos de aceptación final

| Área            | Evidencia exigida                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Instalación     | Checkout limpio, gestor fijado, lockfile reproducible, configuración documentada.                |
| Calidad         | Lint, typecheck, test, build y smoke pasan con scripts reales.                                   |
| Paridad         | Funciones heredadas rastreadas; eliminaciones deliberadas justificadas y aceptadas.              |
| Discord         | Registro real, comandos accesibles, interacciones caducadas, permisos y errores probados.        |
| Datos           | Migración idempotente, conteos/IDs/saldos/XP conservados y restore probado.                      |
| Seguridad       | OAuth, sesión, permisos, aislamiento guild, secretos y endpoints críticos verificados.           |
| Música          | Prueba de voz en NodeLink y Lavalink; seek, stop, autoplay, recuperación y failover comprobados. |
| Plugins         | Matriz por capacidades/versiones; controles incompatibles deshabilitados.                        |
| Web             | Login, dashboard, player y acciones conectados a backend; responsive y accesibilidad.            |
| Realtime        | Reconexión, snapshot, concurrencia, autorizaciones y orden de eventos.                           |
| Workers         | Idempotencia, reinicios, fallos y reintentos acotados.                                           |
| Infraestructura | Staging, métricas, logs, healthchecks, carga y rollback medidos.                                 |
| UX y marca      | Assets aprobados, estados de UI, mensajes y revisión de flujos completos.                        |
| Documentación   | README, créditos, licencia, API, comandos, operación y troubleshooting actualizados.             |
| Release         | CI verificado en commit candidato, sin errores críticos abiertos y autorización de producción.   |

No sustituir estas pruebas por screenshots, mocks, una compilación aislada o conteos de archivos. Los mocks complementan las pruebas reales; no las reemplazan. No ocultar warnings o fallos mediante cambios artificiales de configuración. Los criterios históricos de aceptación recuperados se agregan a esta matriz.

## 6. Rutina de ejecución para Gemini

1. Leer las instrucciones del repositorio, este plan y el registro de progreso. Revisar herramientas y permisos disponibles.
2. Elegir el siguiente lote coherente según dependencias, no necesariamente el primer checkbox de una fase bloqueada.
3. Inspeccionar código, referencias y contratos actuales. Para APIs de terceros, usar documentación oficial y el código/versiones instalados; no confiar en nombres de métodos inventados.
4. Escribir o actualizar tests pertinentes, implementar y corregir causas raíz. Mantener cambios enfocados.
5. Ejecutar verificaciones relevantes. Si una falla, diagnosticar y arreglar o documentar bloqueo; distinguir falla de código y falla ambiental.
6. Revisar el diff completo, efectos laterales, seguridad, licencias y compatibilidad. No introducir secretos ni cambios de unrelated scope.
7. Actualizar documentación y matriz; crear commit local descriptivo si está autorizado por el flujo de trabajo. Push/PR solo si los permisos e instrucciones del propietario lo permiten.
8. Continuar con el siguiente lote independiente hasta alcanzar un gate, límite de sesión o bloqueo real. Guardar continuidad exacta antes de terminar.

No es necesario pedir aprobación por cada refactor reversible. Sí es necesario consultar decisiones irreversibles o de alcance no aprobado. Las versiones exactas de dependencias nuevas se eligen verificando compatibilidad y estabilidad; no actualizar todo indiscriminadamente. No prometer ejecución en segundo plano cuando el entorno no la ofrece.

### Formato de informe al terminar cada lote

```markdown
## Ejecución: Fxx / OB-xxx…

- Estado: PASS / FAIL / BLOCKED / NOT RUN / N/A / PENDING
- HEAD inicial / actual:
- Cambios implementados y motivos:
- Archivos relevantes:
- Pruebas: comando, exit code y resultado real:
- Regresiones o riesgos:
- Decisiones y supuestos:
- Pendientes/bloqueos:
- Commit(s), si existen:
- Siguiente tarea concreta:
```

## 7. Skills Stack OBEY — instalación obligatoria y activación por fase

La fuente de verdad sigue siendo este plan. Las skills no sustituyen el código, documentación oficial ni pruebas. Instalar solo en el workspace OBEY; no globalmente, no en runtime ni como dependencias de producción. No instalar ECC o Superpowers completos, plugins, hooks, MCPs ni extensiones por defecto. Se seleccionan skills portables, con un único flujo de TDD y verificación (Superpowers). Si hay conflicto, prevalecen las restricciones del usuario y del repo, luego este plan y luego las skills; registrar excepciones.

### 7.1 Selección externa

| Origen                                                                  | Skills seleccionadas (verificar nombre exacto en el catálogo)                                                                         | Función                                                  |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [obra/superpowers](https://github.com/obra/superpowers)                 | writing-plans, executing-plans, systematic-debugging, test-driven-development, requesting-code-review, verification-before-completion | Flujo general; evitar repetir TDD/verificación de ECC    |
| [affaan-m/ECC](https://github.com/affaan-m/ECC)                         | backend-patterns, api-design, security-review                                                                                         | Backend y seguridad; comprobar nombres antes de instalar |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | vercel-react-best-practices (o react-best-practices según manifiesto), web-design-guidelines                                          | React/Next, rendimiento y accesibilidad                  |
| [anthropics/skills](https://github.com/anthropics/skills)               | frontend-design, webapp-testing                                                                                                       | Dirección visual y Playwright                            |
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui)                         | shadcn                                                                                                                                | Componentes existentes y CLI                             |
| [mongodb/agent-skills](https://github.com/mongodb/agent-skills)         | mongodb-schema-design                                                                                                                 | Modelado e índices                                       |
| [redis/agent-skills](https://github.com/redis/agent-skills)             | redis-core, redis-connections, redis-security, redis-clustering, redis-observability                                                  | Cache, conexiones y operación                            |

### 7.2 Skills específicas del proyecto

El ZIP complementario incluye estas siete carpetas reales, cada una con su SKILL.md original, listas para copiar en `.agents/skills/`. Si solo tienes el Markdown, crea las carpetas a partir de las especificaciones completas del apéndice A. No reemplazar archivos existentes sin comparar y fusionar.

| Skill                    | Activación                   |
| ------------------------ | ---------------------------- |
| obey-repository-audit    | F00, F01, F12                |
| obey-discord-engineering | F03–F05, F10                 |
| obey-nyxlink-integration | F06, F09                     |
| obey-api-realtime        | F07, F09, F10                |
| obey-wild-joker-ui       | F08–F10                      |
| obey-distributed-runtime | F02, F05, F11                |
| obey-release-gate        | cierre de cada fase, F12–F13 |

### 7.3 Bootstrap F00-SK (antes de OB-001)

1. Verificar `node --version`, `gemini --version`, Git, el estado del repositorio y el soporte de Agent Skills. Leer `npx skills --help` y `npx skills add --help` con una versión del CLI previamente revisada; el CLI de Vercel requiere Node 22.20 o superior según su README consultado. En Gemini, `.agents/skills/` es la ubicación compartida de workspace. No habilitar bypass de permisos.
2. Inspeccionar repositorios oficiales de la tabla: licencia, revisión/commit, archivos SKILL.md, frontmatter, scripts y recursos. No ejecutar código de un tercero sin revisión. Los nombres de ECC y Vercel pueden cambiar; enumerar catálogo y resolver por nombre y descripción, no por un fork similar. Si el nombre exacto no existe, registrar y usar alternativa revisada, no instalar todo.
3. Desde la raíz del repo, instalar individualmente las skills aprobadas con el patrón `npx skills add propietario/repositorio --skill nombre-exacto -a gemini-cli` (verificar sintaxis local). Ejemplos: `npx skills add obra/superpowers --skill systematic-debugging -a gemini-cli` y `npx skills add redis/agent-skills --skill redis-core -a gemini-cli`. Repetir solo para la lista de 7.1. Si el instalador no encuentra una skill aprobada, copiar su carpeta completa desde el commit oficial revisado a `.agents/skills/<name>/`, conservando licencia y recursos. No instalar extensiones MCP para MongoDB o Redis solo por usar sus skills.
4. Copiar las siete skills OBEY. Integrar instrucciones en AGENTS.md y GEMINI.md sin sobrescribir reglas existentes; referenciar este plan y docs/execution. Conservar `skills-lock.json` si se genera, y registrar origen, commit, nombre, licencia, ruta, hash cuando sea posible y estado en `docs/execution/SKILLS.md`. No actualizar automáticamente sin revisar diff.
5. Ejecutar `npx skills list` y, en sesión interactiva Gemini, `/skills reload` y `/skills list`. Verificar que cada skill realmente aparece y que puede activarse en una tarea inocua; registrar resultados. Para otros CLI, revisar sus rutas y mecanismos, copiar/adaptar solo si son necesarios. No asumir soporte universal de hooks, subagentes o comandos específicos de Claude.
6. Si falla la instalación o faltan permisos de red, registrar BLOCKED por skill; seguir con la documentación oficial y las skills locales que estén disponibles. No bloquear la auditoría completa por una skill externa opcional. No declarar instalación verificada sin salida real.

### 7.4 Matriz de uso por fase

| Fase            | Skills externas a activar según la tarea                                             | Skill local                                                  |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| F00–F01         | writing-plans, systematic-debugging                                                  | obey-repository-audit                                        |
| F02             | mongodb-schema-design, redis-core, redis-connections                                 | obey-distributed-runtime                                     |
| F03–F05         | test-driven-development, security-review                                             | obey-discord-engineering; distributed-runtime cuando aplique |
| F06             | systematic-debugging, test-driven-development                                        | obey-nyxlink-integration                                     |
| F07             | backend-patterns, api-design, security-review                                        | obey-api-realtime                                            |
| F08–F10         | frontend-design, shadcn, React best practices, web-design-guidelines, webapp-testing | obey-wild-joker-ui; música/API/Discord según flujo           |
| F11             | redis-clustering, redis-security, redis-observability, security-review               | obey-distributed-runtime                                     |
| F12–F13 y gates | requesting-code-review, verification-before-completion, systematic-debugging         | obey-release-gate                                            |

Usar `executing-plans` en lotes, no cargar todas las skills simultáneamente. Si una instrucción externa exige confirmación para una operación reversible, aplicar el flujo autónomo aprobado por el plan; conservar los gates de seguridad y decisiones irreversibles. Adaptar ejemplos de comandos específicos de otros agentes a las herramientas reales de Gemini. Las skills de UI no autorizan reemplazar Wild Joker ni copiar diseño de terceros.

Fuentes consultadas: [Gemini CLI Agent Skills](https://geminicli.com/docs/cli/skills/), [Vercel Skills CLI](https://github.com/vercel-labs/skills), repositorios de 7.1. No se ha ejecutado la instalación en el entorno real del usuario.

Guardar este documento como `docs/OBEY_PLAN_MAESTRO_V10_GEMINI.md`. Mantener una sola versión activa del backlog, conservar historial y no reiniciar avances existentes.

## 8. Prompt inicial para pegar en Gemini

> Abre el repositorio OBEY-YOUR-MASTER y lee completo `docs/OBEY_PLAN_MAESTRO_V10_GEMINI.md`, además de las instrucciones del repositorio. Este es el plan maestro que debes ejecutar. No construyas un bot nuevo ni sustituyas Testify v2: audita, corrige, migra y completa OBEY sobre su código actual, respetando la arquitectura y el alcance establecidos. Ejecuta primero F00-SK de la sección 7 (instalación selectiva y verificación de skills); después empieza por F00 y registra el estado real con evidencia. Recupera planes anteriores y recursos disponibles. No des por válidas las auditorías históricas sin comprobar el HEAD actual. Trabaja en lotes autónomos, con pruebas, revisión de código y registro de decisiones; no te limites a crear documentación. Continúa con las tareas independientes aunque haya bloqueos externos. No inventes pruebas, versiones ni implementaciones. No publiques ni despliegues producción sin autorización. Mantén actualizado `docs/execution/STATUS.md` con el siguiente paso concreto, para retomar en otra sesión. Entrega al cerrar cada lote un resumen de cambios, pruebas reales, pendientes y commits. Comienza ahora con la auditoría del repositorio.

## 9. Prompt para retomar una sesión posterior

> Lee el plan maestro de OBEY y `docs/execution/STATUS.md`, BACKLOG y TEST_REPORT. Comprueba Git status y HEAD real, revisa los últimos cambios y retoma la siguiente tarea pendiente que no esté bloqueada. No repitas trabajos verificados, no borres cambios existentes y no declares completa una fase sin su gate. Ejecuta el siguiente lote de implementación y pruebas, corrige los errores encontrados y actualiza la continuidad antes de finalizar.

## 10. Decisiones de consolidación y límites

- V10 es el nombre de esta revisión del plan, no una versión publicada de OBEY. Se agregaron IDs, dependencias, gates, seguridad, reglas de operación y pruebas como propuestas de ejecución, no decisiones históricas confirmadas una por una.
- Se mantiene Testify como base y Rostra como referencia, sin cambio a YueBot. La estructura objetivo y separación de servicios deben adaptarse a lo que se encuentre en el código.
- Studio y web player controlan la reproducción autorizada en Discord; audio directo en navegador no se presume. Activity queda condicionada a la viabilidad real. No se añade catálogo propio.
- No se ha certificado el HEAD actual, ejecución de CI, disponibilidad de los 465 recursos, texto completo de los 47 requisitos históricos ni instalación/compatibilidad efectiva de cada skill con la edición concreta de Gemini. Gemini debe verificar estos puntos. No se modificó el repositorio ni se realizaron pruebas en vivo al preparar este plan.
- No prometer ausencia absoluta de errores. El objetivo verificable es pasar los criterios establecidos, resolver defectos críticos y documentar cualquier riesgo residual.

## Apéndice A — Código fuente de las skills propias

Cada bloque es el contenido completo de `.agents/skills/<nombre>/SKILL.md`.

### obey-repository-audit

```markdown
---
name: obey-repository-audit
description: Audita y migra el repositorio OBEY, recupera Testify, inventarios, planes previos y evidencias. Usar al iniciar o retomar fases F00-F01 y F12.
---

# obey-repository-audit

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Leer el plan maestro y STATUS; comprobar HEAD, rama, árbol de trabajo, remotos, instrucciones locales y versiones instaladas. No sobrescribir cambios del usuario.
2. Inventariar módulos y registrar ruta, export, registro efectivo, llamada, permisos, dependencia y prueba. Distinguir código presente de código alcanzable. Recuperar Testify v2, Rostra y activos históricos únicamente desde referencias autorizadas.
3. Ejecutar baseline con scripts reales del repo; registrar comandos, exit codes y causas. Clasificar conservar, corregir, migrar o retirar, justificando cada decisión. No reescribir globalmente.
4. Migrar por cortes reversibles con pruebas de regresión; conservar contratos y datos salvo cambios aprobados. Revisar imports, resolución de paquetes, arranque y rutas.
5. Guardar evidencia, diff, riesgos y siguiente paso en docs/execution. Sin acceso o credenciales: BLOCKED, no resultados ficticios.
```

### obey-discord-engineering

```markdown
---
name: obey-discord-engineering
description: Implementa y audita comandos, eventos, interacciones, permisos, moderación y comunidad de OBEY con Discord.js. Usar en F03-F05 y F10.
---

# obey-discord-engineering

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Verificar versión real de Discord.js y API oficial. Localizar registros de comandos, listeners, intents, partials y scopes; evitar handlers duplicados.
2. Validar permisos de usuario y bot, jerarquía de roles, propiedad de recursos y ámbito de guild tanto en comandos como botones/modales. Aplicar defer/reply según tiempos y evitar doble respuesta.
3. Diseñar mensajes consistentes con recursos aprobados de OBEY: emojis propios existentes, localización, feedback, errores seguros, componentes accesibles y fallback para assets faltantes. No inventar IDs.
4. Probar permisos denegados, guild incorrecta, DM, interacciones expiradas, límites, concurrencia, duplicados y errores Discord. No usar cuentas personales, self-bots o evadir límites.
5. Validar registro en guild de prueba autorizada cuando sea posible; documentar lo que solo está cubierto por mocks.
```

### obey-nyxlink-integration

```markdown
---
name: obey-nyxlink-integration
description: Integra y verifica música de OBEY con NyxLink, NodeLink y Lavalink, capacidades, sesiones y UI de reproducción. Usar en F06 y F09.
---

# obey-nyxlink-integration

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Identificar versión publicada o fuente autorizada de NyxLink y versiones de los nodos. Construir matriz método/evento/capacidad/versiones a partir de contratos reales.
2. Mantener un adaptador único; no duplicar el motor con @discordjs/voice ni asumir paridad LL/NL. Detectar plugins y capacidades antes de ofrecer AutoMix, crossfade, filtros u otras funciones.
3. Implementar cola, voz, seek, pausa, stop, autoplay, volumen, reconexión y failover con transiciones explícitas, idempotencia, timeout y recuperación. Un stop manual no debe activar autoplay salvo decisión explícita.
4. Compartir un estado autorizado por guild entre bot, API y reproductor web. Validar permisos de control y eventos obsoletos. No prometer streaming directo al navegador ni catálogo propio.
5. Probar ambos backends, desconexión, eventos duplicados, cambio de pista, stop y funciones no soportadas. Identificar las pruebas que requieren nodos o Discord reales.
```

### obey-api-realtime

```markdown
---
name: obey-api-realtime
description: Diseña y audita Hono, OAuth Discord, contratos REST/Socket.IO, validación y autorización multitenant de OBEY. Usar en F07, F09 y F10.
---

# obey-api-realtime

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Inventariar rutas y consumidores reales. Mantener tipos y esquemas runtime compartidos; comprobar API y middleware de la versión instalada.
2. Aplicar autenticación, OAuth state y controles CSRF/PKCE cuando correspondan, sesiones seguras, validación de entrada y salida, rate limits y errores sin secretos. No confiar en IDs de guild recibidos del cliente.
3. Autorizar cada acción y suscripción Socket.IO en el servidor; separar guilds, renovar permisos, manejar reconexiones, orden de eventos, versiones y backpressure. Nunca exponer un shell operativo público.
4. Probar contratos, errores, acceso cruzado entre servidores, sesiones revocadas, permisos cambiados y eventos duplicados. Registrar compatibilidad con bot y dashboard.
5. Documentar endpoints y eventos que existan realmente; mantener cambios compatibles o migraciones explícitas.
```

### obey-wild-joker-ui

```markdown
---
name: obey-wild-joker-ui
description: Diseña e implementa interfaces OBEY con identidad Wild Joker y activos existentes, shadcn/ui, Once UI, Next.js y UI musical. Usar en F08-F10.
---

# obey-wild-joker-ui

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Localizar activos y referencias de OBEY V6/V7, tipografía, emojis, paleta y componentes aprobados. Verificar derechos y disponibilidad; no inventar tokens como si estuvieran aprobados.
2. Inventariar flujos del dashboard Testify y preservar paridad funcional. Diseñar landing, dashboard y reproductor con jerarquía visual, estados loading/empty/error/offline y navegación coherente.
3. Centralizar tokens, componentes y patrones; usar shadcn/Once UI selectivamente sin duplicar primitivos. Evitar apariencia de plantilla genérica. No copiar assets o interfaces de terceros.
4. Usar animación y visualizadores solo con propósito y capacidad real; respetar reduced motion, teclado, contraste, foco, responsive y presupuesto de rendimiento.
5. Ejecutar navegador real y revisar capturas desktop/móvil, flujos, accesibilidad y consola. Si falta navegador, registrar NOT RUN. No presentar una captura o mock como flujo funcional.
```

### obey-distributed-runtime

```markdown
---
name: obey-distributed-runtime
description: Audita MongoDB, Redis, BullMQ, sharding Discord y despliegue distribuido de OBEY. Usar en F02, F05 y F11.
---

# obey-distributed-runtime

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Inventariar modelos, índices, consultas y claves/TTL; verificar versiones y topología. Usar datos sintéticos y backups verificados para migraciones. No borrar datos reales.
2. Definir responsabilidades bot/API/worker; utilizar contratos e idempotencia, locks con semántica comprobada, deduplicación de trabajos y política de reintentos, timeouts y dead-letter cuando corresponda.
3. Revisar aislamiento por guild, concurrencia, recuperación, reconexión Redis/Mongo y coordinación de shards; no asumir disponibilidad de cluster.
4. Medir memoria, CPU, latencia, backlog y errores; registrar entorno y carga. Incorporar Pino/OpenTelemetry sin secretos ni PII. Validar health/readiness y apagado ordenado.
5. Probar fallas de dependencias, duplicados, reinicio y rollback en entorno autorizado. No desplegar producción sin autorización.
```

### obey-release-gate

```markdown
---
name: obey-release-gate
description: Verifica calidad, seguridad, evidencia, continuidad y preparación de releases de OBEY. Usar al cerrar cualquier fase y especialmente F12-F13.
---

# obey-release-gate

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Leer criterios de salida de la fase. Revisar diff, cambios no relacionados, compatibilidad, permisos, secretos, licencias y dependencias.
2. Ejecutar scripts reales relevantes: lint, typecheck, unit, integration, build y e2e. No inventar comandos ni sustituir pruebas por documentación. Registrar exit code, entorno y evidencia.
3. Revisar fallas y regresiones; corregir causas raíz y repetir pruebas. Distinguir PASS, FAIL, BLOCKED, NOT RUN, N/A y PENDING; los mocks no validan servicios reales.
4. Actualizar STATUS, BACKLOG, TEST_REPORT y decisiones según el plan. Gate no cierra con verificaciones críticas pendientes; continuar tareas independientes.
5. Comprobar rollback, changelog y artefactos si corresponde. No publicar, hacer push destructivo, desplegar ni migrar datos sin autorización. No afirmar cero errores.
```
