# P1 / G2: deduplicación de la cola nativa

Base `298a1a8f`, con `6eb20298` operativo. Esta unidad cubre el comando por prefijo `removedupes/dedup` ya existente, sin añadir superficies slash ni HTTP.

## Comportamiento

`removeDuplicates` se ejecuta en la serialización por guild y devuelve ahora una promesa del contador eliminado. Su único consumidor de reproducción se migró al adaptador compartido `editar-cola.js`, que espera el resultado antes de confirmarlo. Un cero confirmado informa de que no hay duplicados pendientes; un resultado ausente o una excepción no se presenta como éxito ni expone errores privados.

Dentro de la operación se revalidan sesión, Stop y acceso fresco de actor, bot, canales, voz, MUSIC y políticas DJ por ambos nombres `removedupes` y `dedup`. Si un salto anterior falla y restaura sus pistas, la deduplicación espera esa restauración. Stop invalida la solicitud pendiente antes de modificar otra sesión.

La identidad sigue siendo la igualdad de `encoded` de Queue nativa de NyxLink 0.1.0-dev.2. Se conserva la primera aparición pendiente y su solicitante; títulos iguales con distinta codificación siguen siendo pistas diferentes. La pista actual no participa y no se solicita una transición de audio. La deduplicación persistente de colas guardadas mantiene su contrato independiente.

Al restaurar shuffle, una misma instancia nativa que aparecía varias veces conserva su primera posición original. El snapshot solo ordena pistas que siguen presentes y no resucita las eliminadas. Los nombres, alias y metadatos del comando se compararon con la base y permanecen iguales.

## Verificación

Antes de corregir el motor fallaban cuatro de los cinco casos nuevos; antes de migrar el adaptador fallaban seis de sus once casos. La suite completa pasa **195/195** en host y en la imagen final aislada Node22.23.4/UID1000/sin red: ocho pruebas nuevas y ampliación de los casos comunes de confirmación, Stop y errores a `removedupes`.

Se cubren conservación de la primera pista/solicitante y de la reproducción actual, salto rechazado seguido de deduplicación, permisos revocados, Stop durante espera, instancia nativa repetida al restaurar shuffle, confirmación diferida, contador cero y políticas por nombre/alias. Player y Queue son los reales del SDK con transporte controlado; no acreditan escucha real en Discord.

Pasan tipos, fronteras e integridad de **1055 hashes, 661 comandos y 95 rutas**. No cambian dependencias ni la aceptación funcional del inventario.

## Entrega

Código `1753b9a8`, imagen `release-dedup-20261107-1753b9a8`, ID `c02442f4c226`. Se recreó únicamente `obey_bot`, conservando runtime, dependencias, proveedores y frontend compilado. [Evidencia de entrega](evidence/dedup-release-20261107.json): 20 muestras de arranque, diez saludables consecutivas con HTTP200 y cero reinicios. Salud, portada y API musical responden 200; las acciones existentes `remove`, `move` y `clearqueue` sin sesión devuelven 401. El arranque confirma un nodo de audio disponible y no aparecen patrones de error fatal. Estas lecturas no prueban la ejecución real de dedup por Discord.

Se creó un respaldo nuevo Mongo/configuración a las 18:18 UTC, de 59366830 bytes, con CRC y hashes de tres documentos verificados. Configuración previa y reversión a `release-queue-edit-20261107-6eb20298` conservadas en `/home/OBEY-YOUR-MASTER/.runtime/dedup-release-20261107/`; no fue necesario revertir. Sin cambios de dependencias, se reutilizó su auditoría anterior: 37 moderadas, cero altas/críticas. Commit y documentación permanecen en la rama local de revisión, sin push ni merge.

## Límites

Esta unidad no cierra G2: siguen otros controles/adaptadores y recorridos de aceptación. G3 conserva la aceptación audible, continuidad y failover en dos guilds autorizadas como pendientes; G4 sigue después de la base musical. No se envían comandos, voz ni mensajes reales para estas pruebas.
