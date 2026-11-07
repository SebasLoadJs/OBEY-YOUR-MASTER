# OBEY · Primera implementación en el repositorio privado (05/11/2026)

Rama de trabajo: `feature/obey-main-implementation` de `melodiabl/OBEY-revision-privada`. La copia coincide en los archivos muestreados con los avances de la rama pública más reciente, por SHA Git.

## Aplicado al código

- El perfil de un artista verificado ya no desaparece únicamente porque su proveedor no ofrezca canciones Top Tracks. Se devuelven metadatos y una disponibilidad explícita; otro nodo con Top Tracks reales sigue teniendo prioridad.
- El catálogo de búsqueda diferencia resultados vacíos (`empty`) de fallos (`unavailable`) y fuentes no soportadas (`unsupported`). Devuelve causas seguras bajo `issues`, sin reenviar mensajes crudos de plugins, nombres de host ni credenciales.
- El servicio de catálogo y su ruta HTTP comparten el contrato. No se alteraron SDK, credenciales ni nodos; se agregaron tests aislados.

## Límites y aceptación pendiente

Estas correcciones no aseguran que Spotify, artista y álbum funcionen en todos los nodos. Faltan capacidad real del proveedor, LavaSearch y LavaSrc, tests con respuestas reales anonimizadas y comprobaciones audibles. Los tests mock no reemplazan las verificaciones en una guild autorizada.

## Próximas unidades según plan

1. Contrato de capacidades por nodo para álbum/artista/pista, observabilidad de causa por fuente y presentación ES/EN en Discord y web.
2. Reparar preview de álbum y Spotify según respuestas reales, cuotas y errores de proveedores.
3. Votaciones, unshuffle, filtros y paridad de controles.
4. Aceptación musical operativa y cierre por módulos de Builder, panel React y API.

Fuentes de planificación: `docs/platform/PLAN-RENOVACION-2026-11-05.md`, `docs/platform/AUDITORIA-MUSICA-CATALOGO-2026-11-05.md`.

**Protecciones:** materiales visuales, landing, `master` público, VPS, Mongo y dependencias intactas.


## Unidad M1.1 — metadatos raíz de NodeLink

Los resultados de NodeLink con `loadType: album` o `artist` pueden devolver un objeto de catálogo como `data`, sin lista de pistas. El adaptador anterior utilizaba `tracksFromResolve` y perdía ese objeto. Ahora conserva el recurso raíz para que pase por los normalizadores de URL canónica y fuente; los resultados tipo pista no se convierten falsamente a álbum o artista. Dos pruebas nuevas cubren álbum y artista sin pista cargada.

No se afirma que los proveedores reales ya estén verificados: falta capturar fixtures del nodo y comprobar su capacidad de resolver las colecciones.

## Revisión de integración — 07/11/2026

Base revisada: `c5e0cb60`. Se revisaron los cambios de catálogo, controles, Builder, reservas de tickets, permisos actuales, deduplicación de logs y razones de bienvenida.

- Los perfiles parciales de artista conservan su identidad y explican en Discord (ES/EN) y web que el proveedor no ofrece canciones populares; no se presentan como una búsqueda vacía.
- Se incorporaron muestras sanitizadas de respuestas reales de NodeLink, con pistas truncadas y codificaciones sustituidas. Las pruebas verifican el contrato real de álbum y Top Tracks Spotify/Apple Music.
- Se reprodujo una carrera con NyxLink real: un voteskip esperando detrás de otro control saltaba una grabación nueva. Ahora el salto valida la identidad de reproducción dentro de la operación serializada y devuelve `stale_track` sin modificar la cola.
- Consulta HTTP de solo lectura a nodos públicos: búsqueda Adela devolvió 20 artistas; Discovery de Daft Punk resolvió 14 pistas; ADÉLA en Spotify y Adele en Apple Music devolvieron 10 Top Tracks cada uno. Estos resultados reflejan la respuesta observada, no una garantía de disponibilidad permanente.

No se importaron carpetas de Soundy: las referencias existentes a ese proyecto preceden a esta revisión. NyxLink continúa como autoridad única del reproductor y la cola. No se incorporaron nodos privados, credenciales ni modificaciones de datos.

Límites: falta aceptación audible y de failover en voz. Las comprobaciones del panel verifican lógica y compilación; el navegador no pudo arrancar con su sandbox en este entorno, por lo que no se afirma una revisión visual. El catálogo inicial completo y la sustitución integral de EJS por React siguen pendientes del plan.

También se reprodujeron y corrigieron dos carreras en «Añadir todo»: solicitudes repetidas mientras una colección espera respuesta y respuestas de una colección anterior que cerraban o desbloqueaban la nueva. Se conservan los datos de la colección actualmente abierta.
