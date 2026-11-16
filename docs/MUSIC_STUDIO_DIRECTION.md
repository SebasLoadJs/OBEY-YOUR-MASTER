# Dirección del estudio musical OBEY

## Referencias observadas (15 de noviembre de 2026)

- **Kennyy WebPlayer** (`player.kennyy.com.br`): servidor activo, búsqueda, cola con persona que añadió cada pista, historial, biblioteca y controles persistentes. La cola vacía comunica su estado con claridad.
- **Rythm** (`rythm.fm`): navegación separada para historial, canciones favoritas, artistas, álbumes y playlists. La portada explica las recomendaciones mediante escuchas recientes, canciones favoritas y artistas frecuentes. Propone empezar por un género y ajustar la lista según Me gusta u omisiones.
- **Spotify Web Player** (`open.spotify.com`): accesos directos a la biblioteca personal, filtros de contenido, mezclas propias y un panel de Ahora suena con contexto del artista y la siguiente canción. El reproductor permanece disponible al navegar.

## Propuesta para OBEY

El rasgo propio de OBEY es la combinación de **mi gusto** y **nuestra sala**. La portada debe tener entradas separadas y explícitas:

1. **Para mí**: Me gusta, historial personal y playlists. Cada recomendación muestra la señal que la originó.
2. **En este servidor**: canciones escuchadas y añadidas por miembros del servidor, con la sala y la cola visibles. No exponer el historial privado de otras personas.
3. **Explorar**: géneros y tendencias de proveedores externos, identificados como tales. Este bloque sirve también para usuarios nuevos.

El reproductor sigue visible durante la navegación. Un panel contextual muestra la pista actual, quién la añadió y qué viene después. La búsqueda permite elegir fuente cuando hay ambigüedad. Cada pista ofrece reproducir, añadir a la cola, Me gusta y añadir a playlist.

## Flujos concretos de OBEY

**Abrir el estudio:** mostrar el servidor y canal de voz seleccionados antes de las recomendaciones. La primera fila recupera canciones propias recientes y playlists; la segunda muestra la actividad del servidor. Cada fila dice si sus datos son personales, compartidos o tendencias externas. Si el usuario cambia de servidor, se actualizan cola y actividad compartida, mientras su biblioteca personal permanece.

**Elegir una canción:** una tarjeta lleva a la información de la pista sin iniciar reproducción por accidente. Un botón visible la reproduce o la añade a la cola del servidor. El usuario ve si quedó en cola, quién la añadió y qué pista viene después. Los controles de Me gusta y playlist actualizan la biblioteca personal sin alterar la cola de otras personas.

**Descubrir música:** empezar por un artista, canción o género elegido por la persona. Enseñar el motivo de cada sugerencia, ofrecer «Menos como esto» y generar una nueva selección sin repetir versiones de la misma grabación. Si no hay señales personales, proponer géneros y tendencias con su fuente visible.

**Sala compartida:** la cola muestra canción, solicitante y posición; el panel Ahora suena muestra servidor, canal, estado de conexión y próxima pista. Los errores de conexión, permisos o fuente se explican junto a la acción que permite recuperarse.

La diferencia frente a las referencias es que OBEY debe permitir pasar de una selección **personal** a una escucha **compartida** en un paso, conservando la procedencia de cada recomendación y el control de la cola del servidor.

## Estructura de código objetivo

Mantener las rutas REST delgadas: autentican y delegan. `recommendationFeed.js` elige semillas y combina resultados; `recommendations.js` consulta fuentes musicales. El siguiente paso es extraer acceso a Me gusta, historial personal y actividad del servidor a un repositorio de datos con funciones explícitas (`getUserLikedTracks`, `getUserRecentTracks`, `getGuildRecentTracks`). Los componentes de la portada deben separarse por propósito (`PersonalRecommendations`, `GuildListening`, `MusicCharts`), conservando `MusicStudio` como coordinador.

Los nombres deben expresar la acción o el dato real: `stream` solo para emisión continua; `track` para canción, `queue` para cola, `source` para proveedor, `guild` para servidor Discord. Evitar nombres como `data`, `item` o `handleThing` en límites de módulos.

## Validación pendiente antes de publicar

Probar con usuario nuevo, usuario con Me gusta, usuario con historial y servidor con actividad independiente. Verificar cambio de servidor, canciones duplicadas de distintas fuentes, resultado no reproducible, fallo de nodo Lavalink y cola concurrente. Medir tiempo de búsqueda y porcentaje de pistas que llegan a sonar.
