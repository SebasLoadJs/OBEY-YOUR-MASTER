# Nodos de música de OBEY

`registry.json` es el registro de nodos públicos del proyecto. El bot lo carga directamente desde este directorio; Docker lo incluye al construir la imagen. Ya no necesita un volumen `.runtime/nodes` ni `LAVALINK_NODES_FILE`.

El registro conserva los proveedores usados por OBEY en la última evidencia del proyecto: Trinium NodeLink 1 y 2, Nazha y MilloHost. Los cuatro respondieron a `/v4/info` y devolvieron resultados `ytmsearch:` el 15 de noviembre de 2026. El bot mide su estado real al ejecutarse y usa NyxLink para elegir y recuperar conexiones. Que una búsqueda responda no confirma el audio en Discord.

Para actualizar un proveedor, modifica su entrada en `registry.json`, ejecuta `npm test`, reconstruye la imagen del bot y reinicia solo el bot. Mantén IDs estables para conservar las preferencias de los servidores. Las credenciales del nodo local siguen viniendo de las variables `LAVALINK_*` y la entrada local opcional de `config/nodes.json`; nunca se publican en las respuestas de la API. Si `config/nodes.json` conserva una entrada antigua con el mismo ID o host, prevalece la del registro musical.

Fuentes de los datos públicos: [TriniumHost](https://lavalink-status.triniumhost.com/), [Nazha](https://github.com/knownasrazi/nazha-free-lavalink), [listado de Lavalink](https://lavalink-list.darrennathanael.com/SSL/Lavalink-SSL/).
