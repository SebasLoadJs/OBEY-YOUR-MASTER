# P1 / G2: eliminación, movimiento y vaciado de cola

Base `47af4301`, con `cca27cb9` operativo. Abarca `removetrack/remove/rm/del`, `move/mv` y `clearqueue/cq/clear` por prefijo, sus tres equivalentes slash y las acciones HTTP existentes.

## Comportamiento

Las tres ediciones se ejecutan en la misma serialización por guild que los demás controles. Eliminar captura la identidad de la pista; mover captura origen y destino antes de esperar. Si otra operación cambia esas posiciones, la edición devuelve `music_queue_changed` sin actuar sobre una pista distinta. La conexión/sesión y el contador de Stop también se revalidan antes de modificar Queue nativa.

El vaciado espera a los controles anteriores, de modo que el rollback de un salto rechazado no reponga canciones después de vaciar. Elimina las pistas pendientes al ejecutarse, conserva la grabación actual y autoplay, y desactiva shuffle y su snapshot. Las solicitudes posteriores mantienen el orden normal de la cola de operaciones. No equivale a Stop ni cancela por sí solo búsquedas todavía no encoladas.

**Cambio del contrato interno:** `clearQueue` ahora devuelve una promesa del contador, igual que las otras mutaciones asíncronas. Todos sus consumidores de prefijo/slash/HTTP y la prueba anterior esperan el resultado. `remove` sigue devolviendo la pista eliminada y `move` sigue devolviendo `true`. Los tres aceptan opciones internas `{expected, authorize}` para la selección y el acceso comprobados dentro de la operación.

Las seis entradas Discord comparten `editar-cola.js`; las comprobaciones actuales de miembro, bot, canales, permisos, voz y MUSIC se reutilizan con `jump` mediante `control-access.js`. Eliminar respeta tanto el nombre de política `removetrack` como `remove`. Se captura la sesión antes del ACK de Discord y no se confirma nada después de Stop o sin un resultado válido. Un contador cero de vaciado se presenta como cola ya vacía.

Prefijo y HTTP usan enteros completos seguros. La ruta HTTP espera al vaciado y limita los errores de estas ediciones a motivos seguros en ES/EN, conservando su estructura y middleware. No se copian excepciones privadas a las respuestas. Los nombres, aliases y opciones de registro de los seis comandos se compararon con la base y permanecen iguales.

## Verificación

La extracción inicial de autorización compartida conservó las **172 pruebas** existentes y quedó separada en `6dcb9ebf`. Cuatro de los cinco primeros casos del motor fallaron antes de su corrección; conservar reproducción/autoplay al vaciar ya funcionaba. Los ocho casos iniciales de adaptadores/HTTP fallaron antes de actualizar sus consumidores.

La suite completa pasa **187/187** en host y en la imagen aislada Node22.23.4/UID1000/sin red externa: siete casos nuevos con Player/Queue reales y ocho de adaptadores/HTTP, algunos parametrizados por seis entradas y varios errores. Comprueba selección sustituida durante espera, vaciado posterior a un salto rechazado, revocación antes de mutar, ausencia de envíos de audio en ediciones normales, Stop, resultados faltantes, contador cero, enteros estrictos, políticas por ambos nombres y errores privados. Los arneses de ruta HTTP conservan las referencias de autenticación y permisos frescos; no sustituyen una prueba OAuth real.

Pasan tipos, fronteras e integridad de **1054 hashes, 661 comandos y 95 rutas**, sin promover la aceptación funcional del inventario. No se ejecutan comandos ni voz reales para verificar estos controles.

## Entrega y límites

Código `6eb20298` (incluye la extracción `6dcb9ebf`), imagen `release-queue-edit-20261107-6eb20298`, ID `81d51dc607b9`. Se recreó únicamente `obey_bot` con una imagen derivada de la operativa, conservando runtime, dependencias, fuentes y frontend compilado. [Evidencia de entrega](evidence/queue-edit-release-20261107.json): veinte muestras de arranque, diez saludables consecutivas con HTTP200 y cero reinicios. Salud, portada y API musical 200; `remove`, `move` y `clearqueue` sin sesión devuelven 401.

Configuración previa y reversión a `release-jump-20261107-cca27cb9` bajo `/home/OBEY-YOUR-MASTER/.runtime/queue-edit-release-20261107/`. Se reutilizó el respaldo Mongo/configuración del mismo día y se volvió a verificar su CRC. No hay migración de datos ni cambios de dependencias; se conserva la auditoría anterior (37 moderadas, cero altas/críticas). La reversión automática quedó preparada y no fue necesario ejecutarla.

Esta unidad no cierra G2: siguen pendientes otros adaptadores y recorridos, incluida la revisión de deduplicación. La aceptación audible y de failover en dos guilds autorizadas de G3 sigue abierta.
