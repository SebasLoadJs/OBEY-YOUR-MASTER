# P1: diagnóstico de búsquedas por intento

Continuación de `fc5f8c63` en `review/music-provider-20261105`.

## Preguntas operativas

1. ¿Qué categoría, proveedor y backend falló, y por cuota, autenticación, timeout u otra causa segura?
2. ¿Cuánto tarda cada intento y dónde queda la cola de latencias p50/p95?
3. ¿Una llamada consultó al proveedor, reutilizó caché o esperó una operación compartida?

`catalog-telemetry.js` responde con eventos JSON `music_catalog_attempt`, `music_catalog_complete`, `music_catalog_skipped` y `music_catalog_cache`. Cada evento contiene `requestId`, `operationId` y `entryPoint`. Una llamada que reutiliza trabajo conserva el ID de operación original y recibe un ID de solicitud propio. Los adaptadores web, API musical y selector Discord fijan explícitamente su origen; los consumidores aún sin marca figuran como `internal`.

Los logs contienen únicamente enums permitidos, IDs aleatorios y duraciones. Se excluyen consultas, títulos, URLs, nombres/credenciales de nodo, IDs de guild/usuario y mensajes de error originales. Las cancelaciones de solicitudes sustituidas figuran como `superseded` y no cuentan como errores del proveedor. Un fallo del transporte de logs no altera el buscador.

Los histogramas usan límites fijos de 10–10000 ms y un último bucket de desbordamiento. `getCatalogMetrics()` del servicio devuelve contadores, buckets acumulados y límites superiores aproximados `p50UpperMs`/`p95UpperMs`; `null` representa el bucket sin límite finito. Los percentiles incluyen todos los intentos, también los sustituidos; `outcomes` permite distinguirlos. No son promedios ni percentiles exactos. Como máximo hay 75 combinaciones de enums y nueve resultados por combinación, sin muestras individuales, consultas ni etiquetas por usuario. Los contadores se reinician con el proceso.

No se añade endpoint público, servicio de métricas, nueva dependencia ni almacén. La cobertura corresponde a búsquedas de texto del catálogo: resolución de URL directa, apertura de perfil de artista y reproducción de audio conservan sus comprobaciones existentes y quedan fuera de esta medición.

## Verificación y muestra real

Siete casos nuevos cubren correlación, redacción, cardinalidad acotada, aislamiento de snapshots, cancelación, cola de latencias, concurrencia/caché y fallos del sink. La suite completa pasa **143/143** en host y en la imagen candidata con Node22.23.4, UID1000 y sin red externa. Pasan tipos, fronteras e integridad de 1048 hashes, 661 comandos y 95 rutas. Auditoría backend: 37 moderadas, cero altas/críticas; no se cambiaron dependencias.

[Captura HTTP real](evidence/catalog-telemetry-20261107.json): Discovery/Spotify devolvió un álbum en 1060 ms; Adela/Apple Music devolvió diez artistas en 540 ms; Hello Adele/Spotify devolvió tres pistas en 762 ms. Los eventos muestran respuestas vacías de Lavalink para metadatos, resultados de NodeLink y una petición sustituida sin marcarla como error. Son tres consultas de diagnóstico, no evidencia estadística de rendimiento ni aceptación audible.

## Consulta operativa

Filtrar únicamente los eventos de catálogo del proceso:

```sh
podman logs --since 10m obey_bot 2>&1 | jq -R 'fromjson? | select(.event | strings | startswith("music_catalog_"))'
```

Localizar la primera causa usando `music_catalog_attempt.outcome`; agrupar por `operationId` para reconstruir los intentos y el resultado final. `music_catalog_skipped` distingue soporte ausente de error de red; `music_catalog_cache.mode` distingue `hit` de `shared`. Una ventana sin consultas no genera muestras y no acredita buen rendimiento. El soporte actual corresponde al mantenedor de OBEY; no se configuran nuevas alertas sin una línea base de tráfico real.

## Entrega verificada

Código `30cc605e` (incluye `fc5f8c63`), imagen `release-catalog-20261107-30cc605e`, ID `f5e0f965accc`. Imagen derivada de la base operativa exacta `5de62fb95d6f`, con los 17 archivos versionados modificados desde `393d43ec`. Conserva runtime, dependencias y frontend compilado. Se recreó únicamente `obey_bot`.

[Evidencia de entrega](evidence/catalog-release-20261107.json): 20 muestras de arranque, diez muestras saludables consecutivas con HTTP200 y cero reinicios. Búsqueda real por `/api/music/search`: tres pistas, 1277 ms en la primera llamada y 11 ms al reutilizar caché. La ruta privada de búsqueda respondió 401 sin sesión. Los eventos reales del proceso identifican el origen `web_api`, comparten `operationId` y distinguen resultado, petición sustituida y caché. No se enviaron comandos o mensajes a Discord ni se conectó voz para esta comprobación.

Copia Mongo de 59384260 bytes con CRC correcto y tres documentos de configuración con hashes verificados, conservada bajo `/home/backups/obey-releases/2026-11-07T03-49-58-176Z/`. No hay migración de base de datos.

La reversión conserva la imagen anterior `release-private-review-20261107-393d43ec` y `before.yml` bajo `/home/OBEY-YOUR-MASTER/.runtime/catalog-release-20261107/`. Para revertir, restaurar ese archivo sobre `.runtime/bot-release.yml` y recrear únicamente `bot` con esa configuración. El script de entrega restaura automáticamente la configuración y verifica la imagen anterior si falla la salud; esa rama de reversión quedó preparada y no fue necesario ejecutarla.

La aceptación audible, el failover en voz y G1/G3 completos continúan pendientes.
