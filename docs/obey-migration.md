# OBEY sobre Testify v2

## Decisión y estado

La base del bot, los comandos y el panel procede de Testify v2 (`3597d62`,
versión `2.4.4`). El reproductor, la cola, el catálogo, las letras, la
biblioteca y el estudio musical deben proceder de OBEY. La rama de trabajo es
`feature/obey-v2-base`; el bot OBEY actual sigue atendiendo producción.

La primera integración cambia la identidad visual y el terminal. La segunda
añade los cinco destinos de logs por categoría y una comprobación de audiencia
para mensajes y canales, con herencia de la configuración antigua. Testify
declara 18 tipos de auditoría pero este punto de partida emite 10; ampliar la
cobertura sigue pendiente. Ninguna ruta de música nueva está conectada todavía
y este árbol **no está listo para desplegar**.

El puerto musical comienza con un contrato de estados y revisiones compartido,
un adaptador para la respuesta pública de OBEY, la configuración validada de
nodos NyxLink y lectura compatible de `MusicGuild` y `MusicSession`. El gestor
aún no arranca en Testify: siguen pendientes los comandos, la escritura y
recuperación de sesiones, el catálogo, la biblioteca y el canal WebSocket
autenticado. Las credenciales de los nodos deben llegar por secretos del
entorno, nunca desde el registro antiguo incluido en el código.

El servicio `MusicEngine` ya opera sobre una única cola nativa de NyxLink,
publica fin de cola y fallos de audio, y limpia los intentos que fallan al
conectar o iniciar una canción. El gestor se crea antes del login si se define
`MUSIC_NODES_JSON` en el entorno. `/play`, `/music`, los botones de transporte
y el panel de Discord consumen ese motor directamente. El panel escucha sus
cambios de revisión. La web y la persistencia todavía no están conectadas;
esta rama no debe activarse con el bot de producción.

## Inventario de contratos

| Capacidad             | OBEY actual                                               | Testify v2                                   | Trabajo necesario                                                                                      |
| --------------------- | --------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Voz y reproducción    | NyxLink con nodos Lavalink                                | `@discordjs/voice` y yt-dlp                  | Conectar NyxLink al cliente Testify y retirar su reproductor y comandos musicales                      |
| Estado de cola        | Estado con revisión, persistencia y recuperación          | Cola del reproductor Testify                 | Un único estado OBEY para comandos, API y web                                                          |
| Panel en vivo         | Socket.IO, eventos `player:state` y `player:tick`         | API Hono de ajustes musicales                | Exponer estado y acciones con la sesión y permisos de Testify; validar reconexión y pérdida de eventos |
| Catálogo y biblioteca | Búsqueda, historial, likes, playlists, recomendaciones    | Búsqueda YouTube/SoundCloud                  | Llevar repositorios y rutas OBEY sin datos de demostración ni resultados ajenos                        |
| Estudio web           | Next.js y React, `MusicStudio`                            | Vite y React, página musical solo de ajustes | Adaptar componentes al router, sesión y cliente API de Testify                                         |
| Configuración         | Esquemas `MusicGuild`, `MusicSession` y otros             | `musicSettings`                              | Migrar por servidor sin borrar datos y definir una sola fuente de permisos                             |
| Logs                  | Consola, canales por categoría y protección de privacidad | Pino y un canal de auditoría con 18 eventos  | Mantener Pino como fuente de logs y portar rutas por categoría, filtros y reglas de privacidad         |
| Marca                 | Registro de emojis y assets OBEY                          | Identidad del bot y tarjetas de Testify      | Usar assets OBEY, conservar avisos de licencias de terceros                                            |

## Orden de implementación

1. **Entorno reproducible.** Ejecutar Node 24.11 o superior, instalar con
   `npm ci` y pasar `npm run check` de Testify antes de tocar el bot. Mantener
   esta rama separada de los contenedores y credenciales de producción.
2. **Contrato musical.** Definir en `shared` estados y acciones OBEY, incluidos
   revisión de cola, errores visibles, conexión, permisos y progreso. Cubrir
   cola vacía, canción pendiente, reproducción, pausa, fallo y reconexión.
3. **Motor único.** Adaptar el cliente Testify para NyxLink y portar los
   servicios musicales OBEY. Desactivar los comandos y botones de música
   Testify antes de registrar los equivalentes OBEY para evitar duplicados.
4. **Datos.** Inventariar colecciones OBEY y Testify, copiar a una base de
   ensayo, hacer migración aditiva y comprobar conteos, likes, playlists,
   historial, ajustes por servidor y sesiones recuperables. No borrar las
   colecciones viejas durante el cambio.
5. **API y tiempo real.** Montar rutas musicales en Hono bajo las sesiones,
   CSRF, límites y permisos de Testify. La conexión WebSocket debe autorizar
   cada servidor; la reconexión debe obtener un estado completo si faltan
   eventos. Registrar revisión y motivo de fallo en cada acción.
6. **Estudio.** Adaptar `MusicStudio` y sus componentes al panel Vite; enlazar
   navegación, selección de servidor y autenticación. Probar escritorio y
   320 px de ancho, controles de voz, cola, biblioteca, catálogo y letras con
   fondos animados que respeten movimiento reducido.
7. **Identidad.** Cargar el registro original de emojis y los assets de OBEY
   para comandos, tarjetas y web. Mantener `LICENSE` de Testify y los avisos
   de fuentes y otros materiales que se utilicen.
8. **Logs.** Usar Pino para el registro estructurado, `pino-pretty` para la
   terminal interactiva, `cfonts` y `chalk` para el banner y `consola` para
   avisos de desarrollo. Migrar las cinco categorías de canales de OBEY y
   conservar los controles de privacidad, exclusión y deduplicación. Probar
   la salida JSON de producción y la redacción de secretos.
9. **Cambio controlado.** Ensayar con un bot y base de pruebas. Verificar
   comandos slash individuales, paridad de configuración y música de punta
   a punta. Preparar copia de seguridad y reversión antes de cambiar el token,
   los comandos registrados y el tráfico web de producción.

## Condiciones para desplegar

- `npm run check` y compilación pasan con Node 24.11+.
- Una canción pedida desde la web aparece en cola, suena, avanza de estado y
  se refleja en Discord; pausa, salto y reconexión mantienen la misma cola.
- Biblioteca, likes y playlists conservan sus datos tras la migración.
- El catálogo muestra resultados vinculados al usuario o servidor correcto.
- La web funciona en móvil y muestra estados de carga, vacío, error y conexión.
- Los logs llegan al canal configurado por categoría sin filtrar contenido de
  canales privados hacia canales públicos; los logs de terminal siguen siendo
  útiles en JSON y en modo legible.
- La copia de seguridad y la ruta de reversión han sido ensayadas.

## Recursos visuales encontrados

OBEY conserva sus bases de canvas V6 en el repositorio local. El catálogo de
emojis de producción enumera 339 entradas, pero el registro antiguo apunta a
archivos de imagen que no están en este checkout; antes de portar emojis hay
que recuperar los archivos fuente o reutilizar los emojis de aplicación ya
publicados. El diseño OBEY localizado en Canva dice que sus pantallas nuevas
son conceptos sin aprobar; solo identifica al personaje V6 como aprobado.

Fuente base: <https://github.com/Kkkermit/Testify>. Su licencia MIT exige
conservar su aviso de copyright y permiso en las copias sustanciales.
NyxLink `0.1.0-dev.2` declara licencia OSL-3.0; conservar su licencia y revisar
las obligaciones de redistribución antes de publicar la nueva base.
