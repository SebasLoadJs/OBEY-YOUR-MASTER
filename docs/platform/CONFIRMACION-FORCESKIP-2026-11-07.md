# P1 / G2: confirmación de `forceskip`

Base `05a1f34f`. El comando por prefijo ocultaba un rechazo de NyxLink y anunciaba que la canción había sido saltada. Ahora exige `true` del servicio de salto y, ante rechazo o ausencia de confirmación, responde con un error genérico sin divulgar detalles del nodo. Conserva nombre, alias y metadatos.

Dos regresiones fallaron antes de corregirlo; la prueba de salto confirmado ya pasaba. La suite completa pasa **200/200** en host, junto con tipos, fronteras y clasificación de **1055 hashes, 661 comandos y 95 rutas**. Esto comprueba el adaptador con transporte simulado; no acredita una transición audible real. Entrega operativa pendiente.
