# 03 · Experiencia web y sistema visual

## Dirección aprobada

Una plataforma OBEY, no una colección de dashboards desconectados. Next.js App Router con TypeScript o JavaScript, React y Tailwind. Hono conserva autoridad sobre datos y permisos. Reutilizar los componentes útiles de Testify y del Next actual. No copiar marcas, ilustraciones ni interfaces privadas de terceros. Referencias: Beatra (producto musical), Kennyy (control de sala), Rythm (social), Spotify (biblioteca y catálogo), Testify (configuración). No se verificaron sus flujos autenticados en vivo.

## Navegación y rutas objetivo

| Área            | Rutas propuestas                                                            | Interacciones y estados obligatorios                                                                              |
| --------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Pública         | `/`, `/features`, `/commands`, `/status`, `/docs`, `/premium`               | Invitación, búsqueda de comandos, estado real, idiomas; premium solo si existe oferta                             |
| Descubrimiento  | `/music`, `/music/explore`, `/music/search`                                 | Para mí / En este servidor / Explorar, filtros, resultados paginados, búsqueda cancelable, fuente y error parcial |
| Catálogo        | `/music/tracks/[id]`, `/music/artists/[id]`, `/music/albums/[id]`           | Abrir detalles sin detener audio, añadir/guardar, relacionar entidades, datos faltantes explícitos                |
| Studio          | `/music/studio/[guildId]`                                                   | Selector de canal, sesión, cola, letras, filtros, portada, visualizador según modo, controles persistentes        |
| Biblioteca      | `/library`, `/library/liked`, `/library/history`, `/library/playlists/[id]` | Guardar, eliminar, ordenar, edición, importación autorizada, privacidad                                           |
| Comunidad       | `/community`, `/profile/[id]`, `/collections`, `/leaderboards`              | XP, economía, insignias, reputación, colecciones, visibilidad configurable                                        |
| Servidores      | `/servers`, `/servers/[guildId]`, `/servers/[guildId]/[module]`             | Selector, resumen, permisos, configuración por módulo, auditoría y vista previa                                   |
| Estudio gráfico | `/studio/cards`, `/studio/welcome`, `/studio/profile`                       | Capas, campos dinámicos, undo/redo, preview, guardar, exportar y restaurar                                        |
| Cuenta          | `/account`, `/account/privacy`, `/account/appearance`                       | Conexiones, idioma, temas, privacidad, cerrar sesión y gestión de datos                                           |
| Social opcional | `/activity`, `/play/quiz`, `/play/taste-match`, `/summary`                  | Salas compartidas, invitaciones explícitas, ranking y consentimiento; quiz solo con audio permitido               |

Rutas antiguas `/panel`, `/commands`, `/leaderboard`, `/status` se conservan o redirigen sin perder contexto. Cada ruta requiere contrato, permisos, loading, empty, error, retry y éxito. No mostrar módulos sin implementación como funcionales.

## Interacciones prioritarias

1. Iniciar sesión Discord → seleccionar servidor accesible → abrir Studio → buscar pista → añadir a cola → recibir confirmación del nodo y estado compartido. Al cambiar servidor, preservar biblioteca personal y reemplazar cola autorizada. No confundir estar conectado al sitio con estar conectado a voz.
2. Navegar artista/álbum/playlist conservando consulta, scroll y reproducción. Botón explícito de reproducir, no iniciar por clic en tarjeta. Menú contextual: reproducir siguiente, añadir a cola, favoritos, playlist, abrir detalle, compartir enlace; permisos determinan opciones.
3. Cola con drag & drop, alternativa teclado y botones de mover. Mutación optimista reversible, conflictos por revisión, aviso cuando otro usuario modifica cola. Botones de pausa/volumen no declaran éxito hasta confirmación; marcar pendiente y revertir error.
4. Player persistente en layout musical, mini-player móvil, panel de cola deslizable. Modo portada/letras/visualizador; el visualizador solo obtiene PCM cuando existe acceso autorizado, no simula datos como audio real. Letras sincronizadas con reloj de posición y seek.
5. Dashboard: selección de módulo, editar borrador, validación, vista previa, guardar, confirmar, auditoría, revertir. Acciones destructivas requieren confirmación contextual; cambios no guardados se protegen al salir.
6. Card Studio: capas, campos dinámicos y bounding boxes, guías, undo/redo, preview con datos ficticios, exportación; validar que el servidor reproduzca fielmente el resultado. No publicar por defecto.

## Librerías aprobadas y política de adopción

| Capa                | Herramientas                                                      | Uso                                                                                            |
| ------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Base                | Next.js, React, Tailwind, shadcn/ui                               | Componentes accesibles y layout                                                                |
| Catálogos           | Once UI, React Bits, Magic UI, Aceternity UI                      | Seleccionar y adaptar componentes; registrar licencia y dependencia                            |
| Movimiento          | Motion, Motion Primitives, Rive, Lottie                           | Transiciones, estados, mascota; un motor general, formatos especializados solo donde aportan   |
| 3D                  | Three.js, React Three Fiber, Drei                                 | Activity/escenarios, carga dinámica, fallback 2D                                               |
| Estado              | Zustand, TanStack Query                                           | UI local/global frente a caché de API, evitar dos colas                                        |
| Interacción         | dnd kit, cmdk, Vaul, Embla, Floating UI                           | Ordenación, buscador, drawers, carruseles, flotantes; evitar duplicar primitivas ya instaladas |
| Gráficos            | Recharts, WaveSurfer, React Konva                                 | Métricas, onda autorizada, editor gráfico                                                      |
| UI auxiliar         | Lucide, Iconify, Twemoji, Sonner                                  | Iconos, marcas autorizadas, emoji, notificaciones                                              |
| Formularios y datos | React Hook Form, Zod, TanStack Table, TanStack Virtual, Tiptap    | Configuración, tablas, listas, editor seguro                                                   |
| Opcionales          | React Grid Layout, Howler.js, PartyKit                            | Personalización, audio autorizado, colaboración; no duplicar Socket.IO sin necesidad           |
| Idiomas y calidad   | next-intl o adaptador de i18next existente, Storybook, Playwright | Un catálogo semántico de traducciones, pruebas de componentes y recorridos                     |

Instalar solo cuando una tarea lo necesita. Verificar versiones, licencias, SSR/client boundaries, React 19, tamaño de bundle y dependencias duplicadas. Rive/Lottie no requieren que OBEY programe en otro lenguaje. No añadir animaciones a cada tarjeta; movimiento comunica estado y respeta `prefers-reduced-motion`.

## Identidad y activos

Conservar `assets/obey/production/catalog.json` (claves, hash, fallback) y `assets/obey/v6_production/{music,profile,welcome-farewell}`. Inventariar originales, derivados, locales y permisos. No regenerar, recolorear, sustituir personaje o rediseñar piezas aprobadas sin autorización. Resolver assets por clave y no por ID Discord fijo; registrar faltantes y usar fallback aprobado. Tokens visuales extraídos de originales: color, tipografía, contraste, espacio, radius, sombra, movimiento y semántica. No fijar colores inventados ni tipografías sin revisar activos.

Discord: biblioteca central `discord-ui`, Components V2 con secciones, separadores, botones, miniaturas y menús; conservar embeds cuando una integración lo exija. Moderación muestra caso, usuario, actor, razón, timestamp, estado de DM, acciones autorizadas. Logs: antes/después, autor si consta, canal, referencia y privacidad. Música: estado, artwork, metadatos, progreso, solicitante, próxima pista, controles y navegación hacia artista/álbum. Canvas: mantener originales V6, datos dinámicos separados y prueba de composición. No mezclar payload Components V2 con embeds incompatibles; validar límites Discord.

## Aceptación visual

Capturar escritorio y móvil en navegador real; documentar pantalla, acción y resultado. Probar teclado, foco, nombres accesibles, contraste WCAG AA objetivo, zoom, movimiento reducido, estados lentos/offline y touch. Comparar con referencias visuales obtenidas legítimamente antes de aprobar look final. Medir LCP/INP/CLS y bundle sobre hardware objetivo; establecer presupuestos tras línea base. No cargar 3D, Konva o audio avanzado en landing si no se usan. No afirmar accesibilidad completa sin pruebas.
