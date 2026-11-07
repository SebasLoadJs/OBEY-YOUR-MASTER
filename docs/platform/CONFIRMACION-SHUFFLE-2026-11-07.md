# P1 / G2: confirmación de `/shuffle`

Base `24b61931`. El comando slash difería su respuesta y llamaba a la operación nativa sin capturar un rechazo. Si el nodo fallaba, la interacción podía quedar sin resultado. Una respuesta ausente también se interpretaba como modo desactivado.

Ahora se muestra éxito únicamente cuando `client.music.shuffle` devuelve un booleano confirmado. Si rechaza o no confirma, se edita la respuesta diferida con un error genérico, sin revelar detalles del nodo. Se conservan nombre, opciones y autorización existente; prefijo y restauración del orden nativo no cambian.

Dos regresiones fallaron antes de la corrección y pasan después. La suite completa pasa 197/197 en host y en la imagen aislada Node22.23.4/UID1000/sin red; tipos, fronteras e inventario de 1055 hashes, 661 comandos y 95 rutas también pasan. La comprobación no acredita reproducción audible ni paridad de todos los controles de G2.

## Entrega

Código `e9f32791`, imagen `release-shuffle-ack-20261107-e9f32791`, ID `5ab78a0da913`. Se recreó únicamente `obey_bot`; [evidencia](evidence/shuffle-ack-release-20261107.json) con 20 muestras, diez saludables consecutivas, HTTP200 y cero reinicios. Salud, portada y API musical responden 200; tres acciones privadas existentes devuelven 401 sin sesión. Un nodo de audio quedó disponible y no se registraron patrones fatales al arrancar.

Respaldo nuevo Mongo/configuración con CRC y tres hashes verificados; reversión a la imagen dedup preparada y no ejecutada. Sin dependencias nuevas, se conserva auditoría previa de 37 moderadas y cero altas/críticas. No se ejecutó `/shuffle` en Discord para esta verificación.
