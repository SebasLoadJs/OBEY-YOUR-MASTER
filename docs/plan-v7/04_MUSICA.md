# 04 · Música, catálogo y sesiones

## Núcleo y límites

Testify es el host; NyxLink es el cliente de audio de OBEY. Referencia instalada en OBEY: `nyxlink` 0.1.0-dev.2. Verificar API exacta, rama y compatibilidad con Node 24. Mantener Lavalink y NodeLink como backends externos; no incorporar Native Voice como tercer backend del núcleo. Desactivar motor de Testify y evitar `@discordjs/voice` como segunda implementación musical; otras funciones que lo necesiten se evalúan por separado. No duplicar gestión de nodos, cola, posición o recuperación que ya resuelva NyxLink.

| Capacidad  | Punto de partida                                                | Trabajo                                                                        |
| ---------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Sesión     | `services/music/state.js`, `sessions.js`, manifest              | Adaptar contexto y persistencia, owner de guild, recuperación                  |
| Nodos      | `services/music/nodes/`, NyxLink                                | Salud, capacidades, selección, failover y métricas; comprobar continuidad real |
| Catálogo   | `services/music/catalog/`                                       | Identidad estable, relaciones, normalización y resolución                      |
| Búsqueda   | `api/routes/music.js`, rutas player                             | Un servicio para Discord y web, resultados parciales, timeout                  |
| Biblioteca | `LikedSongsSchema`, `MusicPlaylistSchema`, `MusicHistorySchema` | Importar sin perder identificadores ni privacidad                              |
| Letras     | `services/music/lyrics/`                                        | Proveedor permitido, LRC, fallback sin sincronía, crédito                      |
| UI         | `frontend/lib/use-music.ts`, `use-lyrics.ts`, componentes music | Un store de sesión y conexión por contexto, no otra cola                       |

## Contratos

`Track` contiene id OBEY, referencias de proveedor, título, artistas, álbum si existe, duración, ISRC cuando disponible, artwork, disponibilidad y origen. ISRC ayuda a emparejar pero no prueba equivalencia de versión. Contrastar duración, artista y tipo de grabación, evitar unir remix/live/instrumental por título. IDs estables, vínculos a fuentes, provenance y caché con TTL. Si no se conoce artista/álbum, devolver estado explícito, nunca inventar datos.

`PlayerSnapshot` contiene guildId, sessionId, revision, state, track, positionMs, observedAt, queue, volume, repeatMode, autoplay, filters, nodeHealth y capacidades. `PlayerAction` contiene actionId, expectedRevision, tipo y payload validado. Identidad del actor viene de la sesión autenticada. Acciones con confirmación, deduplicación e idempotencia; Discord y web llaman a la misma operación.

## Comportamiento de reproducción

- Pause/resume/seek/volume/skip/previous/stop: confirmar con nodo o estado autoritativo; no informar éxito prematuro. Stop invalida generación de sesión y cancelación de autoplay/preparación. Evento tardío no reinicia sesión detenida.
- Loop track/queue, shuffle, autoplay, 24/7 y filtros respetan capacidades por nodo. Definir prioridad explícita entre stop, repeat y autoplay. Al desactivar autoplay, cancelar búsquedas/preparaciones y descartar resultados tardíos. Crossfade/normalización solo si backend lo admite y se prueba.
- Failover: detectar, bloquear mutaciones no seguras, transferir si está soportado, recuperar cola y posición razonable, reintentar acotadamente y comunicar interrupción. No prometer reproducción sin corte. No repetir pistas ni crear dos players. Probar nodo EU/US, desconexión, latencia, proveedor 429 y recuperación.
- Acceso: mismo canal de voz y permisos DJ configurados; controles de admin tienen reglas explícitas. Revalidar en cada acción y ante cambios de canal/roles. Limitar búsqueda y evitar URLs arbitrarias hacia redes internas.

## Descubrimiento

Separar gusto personal, historial del servidor y tendencias externas. Recomendaciones con motivo, señales explícitas, deduplicación y feedback «menos como esto». Cold start mediante géneros y tendencias con fuente. Guardar escucha solo con base de privacidad y umbral definido; no contar dos veces reconexiones ni divulgar historial ajeno. Páginas track/artist/album son prioritarias para corregir fallos anteriores. Importar estadísticas con agregados verificables. Rankings públicos opt-in o agregados adecuados.

## Dos modos distintos

1. Discord: audio a canal de voz con NyxLink; web es control remoto autorizado y no recibe audio por defecto.
2. Personal: reproducción independiente en navegador solo con fuente, licencia y API que permitan ese uso; puede usar HTMLAudio/Web Audio o SDK autorizado. Mantener `PersonalSession` distinta de `GuildSession`. No retransmitir streams de nodos, evadir DRM, extraer audio no autorizado ni asumir derechos por acceso técnico. Si una fuente solo ofrece metadata, mostrar «no disponible para reproducción web». Quiz/visualizador/efectos requieren permisos de fuente compatibles.

Activity usa SDK oficial Discord, autenticación verificada, permisos de sala y sincronización. Probar desktop/móvil y restricciones de iframe. Music Quiz, Taste Match, Summary y Card Studio se desarrollan después de que la sesión base sea estable; no simular resultados productivos.

## Pruebas mínimas

Mock de adaptador, integración con nodos de prueba reales, concurrencia de dos usuarios, dos guilds aisladas, autoplay stop, volumen confirmado, seek, skip, reconnect, metadata incompleta, artista/álbum equivalentes y no equivalentes, cambio de servidor, persistencia y permisos. Guardar trazas sin tokens, resultados y versión de nodo. Las pruebas reales requieren credenciales de staging y fuentes autorizadas.
