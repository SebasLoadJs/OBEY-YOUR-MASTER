# P1 / G2: playtop y playskip confirmados y cancelables

Base: `34cf53e8`, con `30cc605e` desplegado. Unidad: `playtop`/`playnext`/`pt`, `playskip`/`ps` y `/music playtop`.

## Comportamiento

Los tres adaptadores comparten `comandos/prioridad.js` y `servicios/prioridad.js`. Mantienen la primera coincidencia como contrato, incluso cuando la URL resuelve una colección. Primero buscan; una búsqueda vacía o fallida no conecta voz. `playtop` conserva la grabación actual e inserta la solicitada a continuación; `playskip` solicita una única sustitución inmediata y conserva la cola restante. Con el reproductor vacío, ambos inician la primera pista.

Se captura la sesión y el contador de Stop antes de esperar la respuesta de Discord y otra vez al iniciar la búsqueda. Stop, sustitución de sesión o cierre del proceso invalidan el resultado tardío. La inserción pasa por `playCollection`/`enqueue` y por las colas nativas existentes; no se crea un segundo motor o cola.

El motor acepta opcionalmente `{front, skip, authorize}` en `playCollection`; los consumidores anteriores mantienen sus valores predeterminados. `authorize` comprueba acceso dentro de la operación serializada, antes de conectar y después de preparar las pistas. Obtiene miembro, bot y canales actuales, valida pertenencia/voz, permisos de conexión y respuesta, estado de MUSIC y políticas DJ/solicitante vigentes. Un fallo impide insertar o confirmar reproducción. Los mensajes compartidos están en ES/EN y no reproducen excepciones privadas del proveedor.

Si el backend rechaza una inserción prioritaria, se retiran solo las nuevas ocurrencias de esa operación mientras siguen vigentes la sesión y la grabación anterior. Esto contempla la recodificación nativa del candidato y conserva duplicados previos. Stop impide que la recuperación restaure una cola que el usuario ya vació.

## Verificación

Se reprodujeron cuatro fallos del motor antes de corregirlos y un fallo adicional del rollback al recodificar el candidato. Las pruebas de adaptadores también reproducían conexión prematura, continuación tras Stop, ausencia de autorización fresca y errores privados en la respuesta.

La suite pasa **157/157** en host y en la imagen aislada con Node22.23.4/UID1000/sin red externa: siete casos nuevos con Player/Queue reales de NyxLink y transporte controlado; siete de adaptadores compartidos, algunos parametrizados por prefijo/slash. Comprueba orden y conservación de cola, un solo envío de reproducción, rechazo de ACK, duplicados, candidato recodificado, revocación después de preparar, Stop durante búsqueda/ACK/reproducción, permisos actuales y ausencia de conexión al no haber resultados. Pasan tipos, fronteras e integridad: 1050 hashes, 661 comandos y 95 rutas. El metadato de registro de los tres comandos permanece igual.

Estas pruebas no conectan voz ni envían mensajes reales a Discord. No cierran G2 ni acreditan escucha/failover de G3. Permanecen pendientes la unificación del resto de entradas de reproducción, `jump`, la revisión de los otros adaptadores y la aceptación operativa en dos guilds autorizadas.

## Entrega

Código `8ce4c08d`, imagen `release-priority-20261107-8ce4c08d`, ID `f237fcbdc8c5`. Se recreó únicamente `obey_bot`, conservando runtime, dependencias, fuentes y frontend compilado. [Evidencia de entrega](evidence/priority-release-20261107.json): veinte muestras de arranque, diez saludables consecutivas con HTTP200 y cero reinicios. Comprobaciones HTTP de solo lectura: salud/portada/búsqueda pública 200, búsqueda privada 401 sin sesión.

La configuración anterior y la reversión a `release-catalog-20261107-30cc605e` se conservan bajo `/home/OBEY-YOUR-MASTER/.runtime/priority-release-20261107/`. Se reutilizó la copia Mongo/configuración del corte anterior del mismo día y se volvió a verificar su CRC; las dependencias y lockfiles permanecen iguales al corte auditado. No hay migración de datos. La reversión automática por salud quedó preparada y no fue necesario ejecutarla.
