<div align="center">

# ♠ OBEY

### Un bot de Discord, una web y una sesión de música compartida.

**Moderación · Comunidad · Música · Configuración**

[Arquitectura](docs/plan-v7/02_ARQUITECTURA.md) · [Plan de entrega](docs/plan-v7/05_EJECUCION.md) · [Verificaciones](docs/verification/F5-02-socket.md)

</div>

---

OBEY reúne comandos de Discord y un panel web en la misma aplicación. La nueva base parte de **Testify v2.4.4** y usa **NyxLink** para controlar nodos Lavalink o NodeLink. El reproductor comparte cola, estado y progreso entre Discord y la web mediante **Socket.IO sobre WebSocket**.

> [!IMPORTANT]
> Esta versión está en migración. La compilación y las pruebas automatizadas no sustituyen una prueba de voz en Discord, una restauración de datos ni una aceptación de producción. Consulta el [plan V7](docs/plan-v7/README.md) para saber qué falta.

## Qué incluye

| Área        | Implementación de la nueva base                                              |
| ----------- | ---------------------------------------------------------------------------- |
| Discord     | Slash y prefix, carga modular, permisos y traducciones                       |
| Música      | NyxLink, catálogo, cola, controles, letras, historial, favoritos y playlists |
| Web         | Panel React/Vite servido por la API Hono del bot                             |
| Tiempo real | Socket.IO 4.8.4, solo WebSocket, salas aisladas por servidor                 |
| Datos       | MongoDB para configuración, sesiones y biblioteca                            |
| Operación   | Logs con Pino, comprobación de salud, imagen Podman y ruta de reversión      |

Los módulos de Testify que aportan moderación, tickets, economía, niveles, comunidad y administración siguen en proceso de adaptación a OBEY. Su existencia en el árbol no implica que la migración de datos o las pruebas reales estén terminadas.

## Arquitectura

```text
Discord ── comandos y botones ──┐
                                ├── Bot Node 24 ── NyxLink ── nodos de audio
Navegador ── Hono + Socket.IO ──┘       │
                                       └── MongoDB
```

Bot y web se sirven desde un solo proceso. El panel envía acciones por HTTP, con sesión y protección CSRF. Socket.IO distribuye snapshots y ticks a la sala del servidor autorizado. Al reconectar, el navegador recibe el estado actual y descarta revisiones antiguas. La autenticación de cada sala usa los mismos permisos del API y se revalida periódicamente.

## Desarrollo local

Requisitos: **Node.js 24.11 o superior**, npm, MongoDB y al menos un nodo Lavalink/NodeLink compatible. Para el panel se necesita una aplicación OAuth2 de Discord con su URL de redirección configurada.

```bash
npm ci
cp .env.example .env
# Completa .env y nodes.json con credenciales de desarrollo
npm run check
npm run build
npm run dev
```

La configuración musical se lee desde `nodes.json`, o desde `MUSIC_NODES_JSON` si se proporciona. Ninguno de esos valores se incluye en Git ni en la imagen. El panel de desarrollo usa `npm run dashboard:dev`; Vite redirige `/api` y `/socket.io` al bot.

## Podman: bot y web

La imagen compila el bot y el panel. En producción, **un contenedor sirve ambos**; Nginx puede publicar HTTPS y reenviar WebSocket al puerto local `3002`.

1. Configura `.env` con las credenciales de Discord, OAuth2, MongoDB y `DASHBOARD_BASE_URL`.
2. Crea `nodes.json` con los nodos de audio y regístralo como secreto de Podman. La imagen lo leerá desde `/run/secrets/music_nodes`.
3. Comprueba que el puerto `3002` esté libre y ejecuta:

```bash
podman secret create music_nodes nodes.json
podman-compose -f podman-compose.yml up -d --build
podman ps --filter name=obey_v2
curl -fsS http://127.0.0.1:3002/api/health
```

El manifiesto [podman-compose.yml](podman-compose.yml) publica el puerto solo en `127.0.0.1`. El servidor del bot lee la web compilada desde `dashboard/dist` y los recursos de Canvas desde `assets`. No publiques la carpeta de desarrollo ni `nodes.json` mediante Nginx.

## Comprobaciones

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Las pruebas automatizadas comprueban el aislamiento entre servidores, la autorización del socket, la reconexión, la API y la interfaz. La aceptación de música requiere además una sesión real de voz en dos servidores de prueba. Cada fase y su evidencia se registran en [docs/verification](docs/verification).

## Estructura

```text
src/              bot, comandos, API Hono y motor musical
dashboard/        panel React y sitio público
shared/           contratos compartidos entre bot y web
assets/           recursos visuales y fuentes de OBEY
docs/plan-v7/     fases, arquitectura y criterios de aceptación
docs/verification evidencias de las fases
```

## Origen y licencia

Esta base deriva de [Testify v2](https://github.com/Kkkermit/Testify), distribuido bajo licencia MIT. OBEY conserva la licencia y los créditos de sus autores originales en [LICENSE](LICENSE). NyxLink y las demás dependencias mantienen sus propias licencias. Los recursos originales de OBEY se gestionan por separado de la licencia del código.

## Compatibility

### Operating systems

La base usa Node.js 24.11 o superior y se verifica en Linux. La imagen Podman incluye las fuentes necesarias para las tarjetas. macOS y Windows pueden ejecutar el desarrollo local con Node 24, MongoDB y nodos de audio externos; el despliegue documentado aquí usa Linux.

## Quick start

Instala dependencias con `npm ci`, configura `.env` y `nodes.json`, ejecuta `npm run check` y `npm run build`. Para iniciar bot y web en desarrollo usa `npm run dev:all`. Usa una aplicación Discord y una base de datos de prueba hasta completar el plan de aceptación.

## 🧭 Full setup guide

1. Crea una aplicación Discord de prueba y configura bot, OAuth2 y URL de redirección.
2. Añade `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `MONGODB_URI`, `DASHBOARD_BASE_URL` y `DASHBOARD_SESSION_SECRET` a `.env`.
3. Configura al menos un nodo en `nodes.json` y comprueba que el bot puede conectarse a él.
4. Ejecuta los gates y levanta la pila Podman descrita arriba.
5. Verifica `/api/health`, el inicio de sesión, un comando de prueba y música en un servidor de staging.

## 🧩 Switching features off

`DISABLED_FEATURES` permite desactivar módulos sin borrar sus datos. Comprueba el impacto en comandos y rutas antes de cambiarlo; la declaración de funciones compartida se prueba automáticamente.

## The website

El sitio público se compila desde `dashboard/` y lo sirve Hono en el mismo puerto que la API. Incluye la documentación de este repositorio. Nginx puede publicar HTTPS y reenviar la raíz al puerto `3002`.

## The web dashboard

El panel usa OAuth2 de Discord, sesión segura y permisos por servidor. La página de música recibe `music:state` y `music:tick` por Socket.IO. Las acciones de control siguen las rutas HTTP protegidas.

### If you put it on the internet

Termina TLS en el proxy, conserva el puerto del contenedor en loopback y reenvía la cabecera `Upgrade` para `/socket.io/`. Configura `DASHBOARD_BASE_URL` con la URL pública y comprueba OAuth2, cookies y CSRF desde esa URL.

## Scripts

`npm run check` ejecuta tipos, lint, formato y pruebas. `npm run build` genera bot y web. `npm run dev:all` arranca el entorno de desarrollo. `podman-compose -f podman-compose.yml up -d --build` construye y levanta la imagen local.

## Slash and prefix

El cargador comparte la implementación de cada comando entre Discord slash y prefix. La disponibilidad de cada superficie depende de los permisos y del módulo habilitado.

## Command categories

Las categorías principales son música, moderación, comunidad, economía, niveles, tickets y configuración. El [catálogo de comandos](docs/commands.md) detalla la superficie registrada en la base.

## Adding your own command

Define el comando en `src/commands/<categoria>/`, declara sus permisos y módulo, y ejecuta `npm run check`. Las pruebas del cargador detectan IDs duplicados y funciones sin declarar.

## ⚙️ How it fits together

Hono y Discord comparten proceso y caché del bot; MongoDB guarda los datos persistentes. NyxLink gestiona el audio externo. Socket.IO publica el estado de cada servidor a su sala autorizada.

## ❓ FAQ

**¿La web reproduce audio en el navegador?** No. La música se reproduce en el canal de voz de Discord; la web controla y observa la sesión.

**¿Socket.IO usa polling?** Esta instalación acepta únicamente WebSocket. Si un proxy bloquea `Upgrade`, el panel muestra una desconexión en tiempo real y las acciones HTTP siguen disponibles.

## 🩺 Troubleshooting

- Si `/api/health` falla, revisa el estado del contenedor y la conexión a Discord y MongoDB.
- Si el socket no conecta, comprueba el proxy `/socket.io/`, la sesión, CSRF y los permisos del servidor.
- Si entra en cola pero no suena, revisa los nodos de audio, la sala de voz, los logs de NyxLink y el estado del player.
