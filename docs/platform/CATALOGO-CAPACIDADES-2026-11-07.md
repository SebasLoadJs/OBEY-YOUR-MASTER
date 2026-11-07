# Catálogo P1: selección por fuente y capacidades vigentes

Base de esta continuación: `393d43ec`, rama local `review/music-provider-20261105` en `/home/OBEY-revision-pruebas`. La rama histórica de implementación quedó en `2ce3e8a3`; el servicio observado ejecutaba la imagen de revisión `release-private-review-20261107-393d43ec`. Se continúa sobre la base de revisión para conservar sus reparaciones de perfiles parciales, álbumes, votaciones, filtros, tickets y permisos.

## Cambio aplicado

- La selección por fuente y soporte de LavaSearch ocurre antes de limitar cada ronda a dos nodos. Un tercer candidato compatible puede responder aunque los dos primeros nodos de audio no ofrezcan metadatos.
- `sourceState` distingue `supported`, `unsupported` y `unknown` a partir de los `sourceManagers` inspeccionados. Las capacidades desconocidas conservan la consulta acotada; YouTube Music reconoce los aliases del proveedor existente.
- La información de plugins y fuentes pertenece a una instancia de nodo y sesión concretas. Una respuesta tardía de otra sesión no actualiza la actual; reconectar invalida la inspección anterior.
- La caché incluye todos los candidatos y sus estados de fuente/plugin. Un cambio de capacidades permite reintentar inmediatamente, sin esperar el vencimiento del resultado anterior.
- Una respuesta vacía de un nodo no oculta el fallo de otro. El contrato `issues` conserva errores seguros de cuota/autenticación, incluso si las fuentes posteriores de la búsqueda automática no están disponibles. Los errores nativos de NyxLink conservan su categoría; una respuesta nula deja de contarse como resultado vacío.
- Las respuestas de peticiones sustituidas por un resultado ganador no alteran después el estado del catálogo. Se conserva la autoridad de NyxLink sobre reproductor/cola y no se penalizan nodos de audio por errores de búsqueda.

## Evidencia

La suite de la base de revisión pasó **125/125**. Los primeros nueve casos de `test/musiccatalog-routing.test.js` fallaron sobre esa base antes de la corrección; se añadió un décimo caso para conservar el motivo de error al agotar fuentes automáticas y se reprodujo otra carrera al retomar una sesión con el mismo ID. La inspección más reciente también invalida las anteriores dentro de una misma sesión. Tras el cambio, **136/136** pasan en host Node **22.23.2** y en contenedor aislado con Node **22.23.4** y las dependencias de la imagen operativa. El contenedor de pruebas monta únicamente los dos archivos de código modificados y la carpeta de tests, sin red externa. Pasan también `typecheck:welcome`, `dependencies:welcome`, `web:typecheck`, `verify-p0-classification` y `git diff --check`. Los dos hashes modificados del inventario se conciliaron sin promover aceptación funcional.

[Captura de solo lectura](evidence/catalog-routing-20261107.json): NyxLink **0.1.0-dev.2**, Lavalink **4.2.2** con LavaSearch y NodeLink **3.8.0** respondieron a la inspección. Dos de los cuatro nodos públicos no respondieron correctamente durante esta muestra. Con el código modificado y el SDK real, las consultas devolvieron:

| Consulta | Fuente / categoría | Resultado observado | Duración |
|---|---|---|---|
| Discovery Daft Punk | Spotify / álbumes | Discovery, identidad canónica | 1221 ms |
| Adela | Apple Music / artistas | 10 perfiles, ADÉLA primero | 615 ms |
| Hello Adele | Spotify / pistas | 3 pistas, Hello primero | 810 ms |

Son muestras individuales, no percentiles ni garantías de disponibilidad. El script de inspección usa un marcador local para habilitar únicamente las consultas HTTP del pool: no abre websocket, crea sesión remota, inicia sesión en Discord ni conecta voz. La evidencia conserva solo IDs públicos, versiones, fuentes, plugins de catálogo y metadatos de muestra.

## Alcance pendiente

Esta entrega no cierra G1/G3 ni P1 completo. La unidad se entregó inicialmente sin desplegar; después se incorporaron la observabilidad por intento y los histogramas y se desplegó junto a `30cc605e`: [continuación y evidencia](CATALOGO-OBSERVABILIDAD-2026-11-07.md). Siguen pendientes la aceptación audible y de failover en dos guilds autorizadas y la migración del reproductor a React.

Contrato contrastado con las fuentes primarias: [información de Lavalink](https://lavalink.dev/api/rest/#get-lavalink-info), [API de LavaSearch](https://github.com/topi314/LavaSearch#api) y el código instalado de NyxLink 0.1.0-dev.2.
