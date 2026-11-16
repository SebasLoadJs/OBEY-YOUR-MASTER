# Plan general de OBEY YOUR MASTER: bot y web

Estado: propuesta de trabajo basada en el checkout local del 15 de noviembre de 2026. El README y ROADMAP contienen rutas y estados históricos que deben contrastarse con el código y el despliegue antes de marcar tareas como completas.

## Resultado buscado

OBEY debe funcionar como un producto coherente: un bot de Discord fiable para música y administración, con una web que permita descubrir música personal, escuchar en un servidor y configurar sus módulos. La identidad visual y el movimiento deben expresar el estado real de la sesión, no decorar pantallas sin propósito.

## Principios de arquitectura

1. Una capacidad tiene una sola lógica de negocio. Slash, prefijo, botones de Discord y web son adaptadores que llaman al mismo servicio.
2. Autenticación, permisos y validación viven en el borde de cada entrada; los servicios reciben una identidad y un contexto explícitos.
3. Los nombres describen el dato o la acción: `track`, `queue`, `guild`, `voiceChannel`, `catalogSource`, `radioStream`. `stream` se reserva para audio continuo.
4. El frontend consume contratos estables; no reconstruye reglas del bot. Eventos en tiempo real incluyen versión de estado y permiten recuperar una instantánea si se pierde la conexión.
5. Migración gradual y compatible con los datos existentes. Cada módulo se acepta antes de retirar su ruta antigua.

## Reutilización de dependencias y código funcional

Antes de implementar una función se revisan, en este orden: la API de la dependencia fijada en el lockfile, el adaptador existente, la lógica de dominio y sus pruebas. No se añade un wrapper que solo cambie nombres, ni se copia código de una dependencia para modificarlo localmente. Una capa propia se justifica si aporta permisos, reglas de OBEY, normalización entre proveedores, compatibilidad, persistencia o un contrato estable para Discord y web.

| Capacidad | Punto de partida existente | Código propio que sí tiene sentido | Decisión a verificar |
| --- | --- | --- | --- |
| Voz, reproductor, cola, historial corto | NyxLink `Manager`, `players`, `player.queue`, `player.previous` | Permisos por servidor, confirmación de acciones concurrentes, estado público para web | Comparar `state.js`, `index.js` y `sessions.js` con las capacidades exactas de NyxLink 0.1.0-dev.2. Mantener una fuente de verdad por dato. |
| Salud, elección y failover de nodos | NyxLink `NodeHealthMonitor`, `leastLoad`, `autoMovePlayers`, `avoidUnhealthyNodes`, `playerHealth`, `voiceConnection` | Preferencia de nodo del servidor, visibilidad pública/privada y métricas de OBEY | Medir qué aporta `nodePool` que NyxLink no resuelve; retirar solo lógica realmente redundante. |
| Búsqueda y resolución de pistas | `client.nyxlink.search` y REST de nodo | Compatibilidad NodeLink/LavaSrc, filtros de fuentes permitidas, ranking y equivalencia de grabaciones | Evitar rutas de búsqueda paralelas que den resultados diferentes en Discord y web. |
| Interacciones Discord | discord.js: comandos, componentes, permisos y respuestas | Autorización de DJ/sala y presentación OBEY | Reutilizar constructores y validación de Discord.js; no mantener controles duplicados con reglas distintas. |
| API y sesión web | Express, sesión Discord, contratos existentes | Comprobación de acceso a cada servidor, CSRF, errores públicos | Rutas finas que llaman los mismos servicios del bot. |
| Actualizaciones en vivo | Socket.IO y revisión de estado ya presente | Canal por servidor, revisión monotónica e instantánea de recuperación | Evitar dos relojes o dos colas independientes entre web y bot. |
| Web y movimiento | React, Next.js, Tailwind, Framer Motion, MotionConfig | Componentes y lenguaje de movimiento OBEY | Reutilizar lo instalado; añadir otra biblioteca solo tras demostrar un límite concreto. |

El código de `services/music/nodes/runtime.js` ya activa opciones de recuperación y selección en NyxLink. `services/music/state.js` enlaza propiedades del estado de OBEY a `player`, cola e historial. Estas dos capas merecen la primera revisión de duplicación. No se asume que una opción configurada funcione bien en producción: se prueba el comportamiento conectado antes de simplificar.

**Patrón para una operación:** `entrada Discord/web → autenticación y permisos → servicio de dominio → NyxLink o repositorio → evento de estado → respuesta`. La misma función de dominio ejecuta `addTrackToQueue`, `skipTrack` o `setLikedTrack`; los adaptadores solo traducen argumentos y formato. Las operaciones concurrentes comprueban revisión de sesión o pista esperada antes de modificar la cola.

**Prácticas de implementación:** archivos y funciones con una responsabilidad; nombres completos para conceptos públicos; tipos o esquemas en límites de módulo; errores con códigos estables; cancelación y tiempo límite en llamadas externas; consultas acotadas; pruebas sobre comportamiento observable; cambios pequeños que preserven API y datos. Eliminar código antiguo únicamente después de verificar paridad, uso real y capacidad de reversión.

## Fase 0: inventario y línea base

- Verificar estructura real, rutas, comandos, datos, dependencias, nodos musicales y estado desplegado. Corregir README y documentación obsoleta.
- Registrar el comportamiento de los flujos críticos: conexión a voz, búsqueda, cola, reproducción, Me gusta, playlists, configuración y moderación.
- Ejecutar CI, análisis de dependencias, tipos y pruebas existentes; clasificar fallos por impacto y reproducibilidad.
- Entregable: mapa de capacidades con estado `funciona`, `incompleto`, `fallando` o `retirado`, más una lista priorizada de errores.

## Fase 1: base técnica compartida

- Separar por capacidades `music`, `guild-settings`, `moderation`, `welcome`, `tickets` y `community`; evitar una reescritura masiva.
- Definir contratos de servicio, errores públicos y eventos. Extraer lógica duplicada de comandos y rutas web.
- Consolidar repositorios de datos y migraciones reversibles. Añadir registros y métricas por operación sin registrar secretos ni datos privados innecesarios.
- Entregable: una capacidad piloto con slash, prefijo y web usando el mismo servicio y pruebas de contrato.

## Fase 2: música fiable en Discord

- Resolver búsqueda, carga, fuente alternativa y deduplicación de grabaciones. Mostrar claramente el origen y los fallos de cada proveedor.
- Hacer robustos la selección de nodo, reconexión, continuidad, cola concurrente, permisos DJ, volumen, autoplay y modo 24/7 donde esté soportado.
- Unificar Me gusta, playlists e historial personal con la web. Mantener separado el historial del servidor y aplicar sus permisos.
- Entregable: pruebas conectadas en dos servidores con varios usuarios y fallos simulados de fuente/nodo.

## Fase 3: catálogo y descubrimiento

- Tres ámbitos visibles: `Para mí` (Me gusta, historial y playlists), `En este servidor` (actividad compartida) y `Explorar` (géneros/tendencias externas).
- Semillas diversas, mezcla de resultados, exclusión de canciones conocidas y versiones repetidas, explicación de cada recomendación y respuesta a `Menos como esto`.
- Experiencia para usuario nuevo y para servidor sin historial. Medir reproducciones logradas, errores y latencia de búsqueda.
- Entregable: portada que cambia correctamente por usuario y por servidor, con pruebas de aislamiento de datos.

## Fase 4: web musical propia

- Arquitectura de pantalla: biblioteca y navegación, área de descubrimiento/búsqueda, contexto de sala/cola y reproductor persistente.
- Flujo de una acción para pasar de una recomendación personal a la cola del servidor; confirmación visible de quién añadió la pista y su posición.
- Identidad OBEY derivada de los recursos aprobados, tipografía, color y jerarquía propios. Sistema de movimiento para cambio de pista, cola, conexión, carga y errores; respetar movimiento reducido y dispositivos modestos.
- Componentes separados por función. Usar Framer Motion, React, Next.js, Tailwind y Socket.IO ya presentes antes de añadir otra dependencia.
- Entregable: revisión visual y funcional en escritorio y móvil, con teclado, lector de pantalla y estados vacíos.

## Fase 5: administración del servidor y resto del bot

- `/setup` y web muestran las mismas opciones y permisos para bienvenida/despedida, registros, moderación, tickets, roles y comunidad.
- Priorizar módulos por uso y fallos reales; retirar o consolidar comandos heredados solo tras inventario y compatibilidad.
- Para cada módulo: vista previa, validación, guardado, auditoría de cambios y recuperación ante error. El bot confirma el mismo resultado que muestra la web.
- Entregable: aceptación de cada módulo en al menos dos servidores con roles y configuraciones diferentes.

## Fase 6: calidad, operación y entrega

- Pruebas unitarias para reglas puras, integración para API/datos y pruebas de navegador para los recorridos críticos. Evitar pruebas que solo repitan la implementación.
- Revisar OAuth, CSRF, permisos por servidor, abuso de API, datos personales y dependencias; comprobar copias de seguridad y restauración.
- CI con comprobaciones obligatorias, métricas de error y latencia, alertas de nodos y despliegue gradual con rollback.
- Entregable: versión candidata con evidencias de pruebas y lista explícita de límites conocidos.

## Orden de ejecución

0 → 1 → 2 y 3 → 4 → 5 → 6. La calidad y seguridad acompañan cada fase. No se declara una fase terminada por tener archivos, pantallas o comandos registrados: debe superar sus recorridos de aceptación.
