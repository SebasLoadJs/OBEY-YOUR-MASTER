# P1: catálogo y panel musical — 07/11/2026

## Alcance entregado

- El panel React en `/app/?server=…&view=music` presenta búsqueda por canción, álbum y artista, selector de fuente, preview de colecciones y Top Tracks de artistas. La biblioteca existente en React conserva playlists, favoritos, recientes y top del servidor.
- El reproductor muestra estado, controles, letras, favoritos y cola paginada. La nueva página de cola exige sesión, permisos vigentes y gestión del servidor. Las respuestas de controles y de añadir no revelan excepciones del proveedor.
- `/music/:guildId` conserva el control de acceso y redirige al panel React. La portada sigue intacta.
- OAuth conserva `/panel` y `/app/` como destinos permitidos tras autorizar en Discord. Otros destinos vuelven a `/dashboard`.
- Una sesión real informó `/?error=auth_failed` después del despliegue. El retorno de ruta anterior es un problema separado; se añadió diagnóstico por etapa del callback sin registrar credenciales ni datos de usuario. El cierre de esta incidencia depende de un nuevo intento de autorización.

## Verificación

- Suite Node: 207 casos; tipos y frontera de dependencias; build estático de Next.js; clasificación e inventario de fuentes.
- Navegador automatizado con API simulada: búsqueda, preview, añadir, 55 pistas paginadas, letras, favorito y ancho móvil de 375 px sin desbordamiento. Los 404 de Socket.IO ocurren en el proxy de `next dev`; el fallback HTTP mantiene el estado. La conexión de producción se comprueba después del despliegue.
- No se enviaron mensajes ni se inició audio en THZ u OBEY durante este checkpoint.

## Límites y siguiente fase

- G1 requiere todavía evidencias E2E con cada fuente en Discord y web. Las pruebas aisladas y la vista React no certifican que todos los proveedores respondan en este momento.
- G3, audición y failover reales en dos servidores, queda para la revisión del usuario según lo acordado.
- La web completa continúa por G5 a G8 del plan principal: módulos internos, panel React, API y cierre transversal. Este checkpoint cierra la migración del reproductor, no toda la web.
