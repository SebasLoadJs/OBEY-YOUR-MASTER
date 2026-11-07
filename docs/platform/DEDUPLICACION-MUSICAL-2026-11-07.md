# P1 / G2: deduplicación de la cola nativa

Base `298a1a8f`, con `6eb20298` operativo. Esta unidad cubre el comando por prefijo `removedupes/dedup` ya existente, sin añadir superficies slash ni HTTP.

## Comportamiento

`removeDuplicates` se ejecuta en la serialización por guild y devuelve ahora una promesa del contador eliminado. Su único consumidor de reproducción se migró al adaptador compartido `editar-cola.js`, que espera el resultado antes de confirmarlo. Un cero confirmado informa de que no hay duplicados pendientes; un resultado ausente o una excepción no se presenta como éxito ni expone errores privados.

Dentro de la operación se revalidan sesión, Stop y acceso fresco de actor, bot, canales, voz, MUSIC y políticas DJ por ambos nombres `removedupes` y `dedup`. Si un salto anterior falla y restaura sus pistas, la deduplicación espera esa restauración. Stop invalida la solicitud pendiente antes de modificar otra sesión.

La identidad sigue siendo la igualdad de `encoded` de Queue nativa de NyxLink 0.1.0-dev.2. Se conserva la primera aparición pendiente y su solicitante; títulos iguales con distinta codificación siguen siendo pistas diferentes. La pista actual no participa y no se solicita una transición de audio. La deduplicación persistente de colas guardadas mantiene su contrato independiente.

Al restaurar shuffle, una misma instancia nativa que aparecía varias veces conserva su primera posición original. El snapshot solo ordena pistas que siguen presentes y no resucita las eliminadas. Los nombres, alias y metadatos del comando se compararon con la base y permanecen iguales.

## Verificación

Antes de corregir el motor fallaban cuatro de los cinco casos nuevos; antes de migrar el adaptador fallaban seis de sus once casos. La suite completa pasa **195/195** en host: ocho pruebas nuevas y ampliación de los casos comunes de confirmación, Stop y errores a `removedupes`.

Se cubren conservación de la primera pista/solicitante y de la reproducción actual, salto rechazado seguido de deduplicación, permisos revocados, Stop durante espera, instancia nativa repetida al restaurar shuffle, confirmación diferida, contador cero y políticas por nombre/alias. Player y Queue son los reales del SDK con transporte controlado; no acreditan escucha real en Discord.

Pasan tipos, fronteras e integridad de **1055 hashes, 661 comandos y 95 rutas**. No cambian dependencias ni la aceptación funcional del inventario. Entrega de la imagen final y observación operativa pendientes en este corte.

## Límites

Esta unidad no cierra G2: siguen otros controles/adaptadores y recorridos de aceptación. G3 conserva la aceptación audible, continuidad y failover en dos guilds autorizadas como pendientes; G4 sigue después de la base musical. No se envían comandos, voz ni mensajes reales para estas pruebas.
