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
