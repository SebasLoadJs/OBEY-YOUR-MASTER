# P1 / G2: confirmación de `/shuffle`

Base `24b61931`. El comando slash difería su respuesta y llamaba a la operación nativa sin capturar un rechazo. Si el nodo fallaba, la interacción podía quedar sin resultado. Una respuesta ausente también se interpretaba como modo desactivado.

Ahora se muestra éxito únicamente cuando `client.music.shuffle` devuelve un booleano confirmado. Si rechaza o no confirma, se edita la respuesta diferida con un error genérico, sin revelar detalles del nodo. Se conservan nombre, opciones y autorización existente; prefijo y restauración del orden nativo no cambian.

Dos regresiones fallaron antes de la corrección y pasan después. La suite completa pasa 197/197 en host; tipos, fronteras e inventario de 1055 hashes, 661 comandos y 95 rutas también pasan. La comprobación no acredita reproducción audible ni paridad de todos los controles de G2. Entrega operativa pendiente hasta verificar la imagen final.
