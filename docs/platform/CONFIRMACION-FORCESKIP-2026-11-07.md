# P1 / G2: confirmación de `forceskip`

Base `05a1f34f`. El comando por prefijo ocultaba un rechazo de NyxLink y anunciaba que la canción había sido saltada. Ahora exige `true` del servicio de salto y, ante rechazo o ausencia de confirmación, responde con un error genérico sin divulgar detalles del nodo. Conserva nombre, alias y metadatos.

Dos regresiones fallaron antes de corregirlo; la prueba de salto confirmado ya pasaba. La suite completa pasa **200/200** en host e imagen aislada Node22.23.4/UID1000/sin red, junto con tipos, fronteras y clasificación de **1055 hashes, 661 comandos y 95 rutas**. Esto comprueba el adaptador con transporte simulado; no acredita una transición audible real.

## Entrega

Código `d73ad83d`, imagen `release-forceskip-ack-20261107-d73ad83d`, ID `003965f63bb6`. Se recreó únicamente `obey_bot`; [evidencia](evidence/forceskip-ack-release-20261107.json) con 20 muestras, diez saludables consecutivas, HTTP200 y cero reinicios. Salud, portada y API musical responden 200; tres acciones privadas existentes devuelven 401 sin sesión. Un nodo de audio quedó disponible y no se registraron patrones fatales al arrancar.

Respaldo nuevo Mongo/configuración con CRC y tres hashes verificados; reversión a la imagen de shuffle preparada y no ejecutada. Sin dependencias nuevas, se conserva la auditoría previa de 37 moderadas y cero altas/críticas.
