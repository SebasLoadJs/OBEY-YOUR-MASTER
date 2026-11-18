# 05 · Ejecución, pruebas y entrega

La elección de núcleo está cerrada: Testify. Cada fase contiene pruebas de aceptación; si falla una, corregir y repetir, sin reemplazar producción ni declarar resultados inexistentes. Únicamente JS/TS para código de aplicación. No crear otra rama remota ni hacer commits sin instrucción expresa; trabajar en checkout aislado local. No borrar ramas, historial, archivos de producción ni datos. Mantener pruebas y evidencias.

## Fases y gates

| Fase | Trabajo                                                 | Gate de aceptación                                                                                                             |
| ---- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| F0   | Fijar revisión OBEY y Testify, inventario y respaldo    | Revisiones, licencias, comandos, rutas, schemas, activos e incidencias identificados; restauración en staging                  |
| F1   | Importar Testify 2.4.4, instalar con Node 24 y lockfile | Build, typecheck, lint y tests originales ejecutados; fallos documentados y resueltos; arranque con token de prueba            |
| F2   | Rebranding y núcleo modular                             | Identidad OBEY, traducciones, permisos, slash/prefix, registro sin duplicados, loader adaptado y tests                         |
| F3   | Adaptar módulos multipropósito y migración de datos     | Moderación, seguridad, logs, tickets, economía, niveles, roles, comunidad y sistemas OBEY conservados; reconciliación de datos |
| F4   | NyxLink, catálogo, biblioteca                           | Motor Testify desactivado; Discord playback, failover, acciones confirmadas, búsqueda/álbum/artista y datos persistentes       |
| F5   | Hono, permisos y realtime                               | Contratos REST/socket, OAuth, aislamiento guild, reconexión, rutas antiguas compatibles                                        |
| F6   | Next.js y design system                                 | Navegación y dashboard funcionales; componentes aprobados; pruebas UI y accesibilidad                                          |
| F7   | Music Studio                                            | Cola, controles, navegación, biblioteca, letras, estados de error, sincronización multiusuario                                 |
| F8   | Comunidad, editor de tarjetas y experiencias sociales   | Canvas V6, colecciones, estadísticas, diseño responsive y permisos                                                             |
| F9   | Activity, quiz, audio personal autorizado               | SDK y fuentes verificadas, pruebas específicas; si no hay autorización, función deshabilitada                                  |
| F10  | Operación y transición                                  | CI verde, restauración probada, pruebas E2E, canary, rollback y aprobación explícita para producción                           |

El orden admite trabajo paralelo sin violar dependencias. No migrar todo el árbol al monorepo antes de que el núcleo funcione. Conservar código original de Testify cuando aporta valor, evitar refactor cosmético sin pruebas. Adoptar pnpm/Turborepo después de F1, en cambio separado y verificable.

## Estrategia de pruebas

Mantener Jest existente de Testify y node:test de OBEY inicialmente; Vitest para paquetes nuevos solo si se justifica y sin perder suites. Playwright para flujos web; Testing Library, Storybook y pruebas visuales para UI; integración Mongo aislada y adaptador de audio simulado; pruebas reales aparte con credenciales de staging. Un test por regresión concreta. No convertir mocks en evidencia de audio real.

| Área              | Pruebas obligatorias                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Loader y comandos | IDs/aliases únicos, disabled modules, permisos bot/usuario, defer/reply, slash/prefix equivalentes, errores localizados |
| Moderación        | Jerarquía, auto-objetivo, owner, casos, apelación, sanción temporal tras restart, logs sin datos innecesarios           |
| Seguridad         | Anti-raid, anti-nuke, límites de API, abuso de botones, OAuth state, CSRF, IDOR, aislamiento de guild y usuario         |
| Tickets           | Abrir/claim/cerrar, transcripción, roles, concurrencia, tickets previos conservados                                     |
| Economía/XP       | Saldos, inventario, transferencias atómicas, cooldown, deduplicación, migración y ranking                               |
| Bienvenida/perfil | Canvas V6 con datos dinámicos, fuentes, fallback, hashes, usuario sin avatar, textos largos, idiomas                    |
| Música            | Pruebas de 04_MUSICA, dos guilds, permisos DJ y equivalencia Discord/web                                                |
| API               | Contrato Zod, autorización por recurso, paginación, límites, timeout, errores y revisiones                              |
| UI                | Desktop/móvil, teclado, foco, reduced motion, red lenta, vacío, error, retry, rutas y refresh, player persistente       |
| Operación         | Restart, backup/restore, health, caída de nodo/Redis/Mongo, jobs idempotentes, rollback                                 |

## CI y evidencia

Ejecutar scripts reales de los manifiestos fijados antes de introducir otros: Testify `npm run build`, `npm run check`, `npm run test`, `npm run test:coverage`; OBEY `npm test`, `npm run web:typecheck`, `npm run web:build`. No ejecutar `db:wipe` ni deploy global. Después de migrar workspaces, documentar equivalentes pnpm. Validar lockfile reproducible, dependencias/avisos, análisis de imports, lint, typecheck, tests, build y secretos. No afirmar cobertura hasta medirla. No forzar 100% a costa de tests inútiles; exigir cobertura de rutas críticas y regresiones.

Guardar por tarea `docs/verification/<task-id>.md`: commit de partida, alcance, archivos, comandos ejecutados, resultado/exit code, logs sanitizados, capturas cuando corresponda, límites, regresiones y rollback. Estados: pendiente / en curso / bloqueado / verificado / aprobado para producción. Un archivo generado no equivale a una función verificada.

## Despliegue y operación

Staging con aplicación Discord y DB distintas. Restaurar copia anonimizada o datos sintéticos. Mantener un escritor por capacidad. No publicar comandos globales ni enviar mensajes a usuarios reales durante pruebas. Validar dos servidores de prueba. Definir canary autorizado, ventana de transición, backup final, pausar jobs antiguos, registrar versión, comprobar sesiones y health, y solo entonces cambiar servicio. Si falla, restaurar versión anterior y reconciliar mutaciones; no ejecutar ambas versiones al mismo tiempo. No eliminar la base antigua hasta comprobar recuperación y obtener aprobación.

## Definición de terminado

Código y tests incluidos; aceptación observable; licencias preservadas; documentación y configuración actualizadas; no secretos; no pérdida de datos ni módulos no aprobados; rollback disponible. Para funciones externas: evidencia real o bloqueo explícito. Producción requiere autorización independiente. Este plan no implica despliegue ni commit automático.
