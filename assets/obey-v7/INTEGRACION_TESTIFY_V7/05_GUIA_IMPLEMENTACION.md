# Integración visual práctica — Testify → OBEY

## Orden
1. Mantener Testify como base: no portar cargadores viejos. Leer el índice y archivos de origen; revisar T por separado.
2. Hacer backup de los 339 Application Emojis actuales. `client.application.emojis.fetch()` desde entorno del bot; NO exportar token. Cotejar nombre, hash/archivo local cuando sea comparable y animated. Si el CDN transforma PNG a WebP no comparar hashes de bytes de formatos distintos como identidad. Confirmar visualmente/por metadatos. No crear duplicados ni borrar originales. El nombre no demuestra identidad. C15 bloqueado; M09/M10 excluidos.
3. Crear/actualizar un único `src/config/emojis.ts` (nombre propuesto) que centralice claves semánticas e IDs verificados. Mantener `src/config/theme.ts` y `categories.ts`; no añadir singleton, DB extra ni un gestor por comando. Separar icono textual y componente. Usar Unicode de respaldo mientras falte un ID; las T permanecen pendientes. No guardar tokens.
4. Adaptar `src/lib/discord/components.util.ts` si el helper necesita objeto `{id,name,animated}` o Unicode para `setEmoji`. En texto usar `<:nombre:id>` / `<a:nombre:id>`; en botones y opciones usar emoji resoluble; jamás poner Markdown de emoji en placeholder, customId, URL o identificador de comando. Los emojis personalizados no sustituyen etiquetas accesibles.
5. Cambiar categorías y estados centrales primero; luego mensajes/embeds, tickets, economía, comunidad, seguridad y eventos. Confirmar cada uso concreto y sus subcomandos, no reemplazar caracteres globalmente. Dejar los emojis Unicode en entrada del usuario, texto literal, reglas de juegos y fallback. No alterar IDs, permisos, estado de botones, traducciones ni datos.
6. Integrar Canvas y juegos en renderizadores existentes; música se integra con NyxLink y sus estados reales, no reimplantar el motor nativo de Testify. Cuidar carga de adjuntos, traducciones, truncado, interacción y fallback si falla una imagen.
7. Validar con pruebas y servidor de desarrollo antes de publicar. No commits, despliegues ni subidas/borrados a Discord sin autorización.

## Diseño de mensajes
- Confirmación: un icono de estado + texto claro. Error: un icono + causa y acción útil. Aviso: icono solo si aporta contexto. No copiar decoración de la web.
- Embed de moderación: E109/E111/E113 según sanción real, título, miembro, moderador, motivo, caso, fecha; sin banners grandes por defecto. Logs con icono semántico E, respetando privacidad y deduplicación.
- Menú ayuda: icono B65, título, opciones por categoría, navegación B59/B60. Si un icono no puede representarse en placeholder, mantener texto simple.
- Ticket: encabezado A-ticket, botones cerrar/reclamar/miembros, estados y transcript. No confundir reclamar con confirmar ni bloqueo con cierre.
- Music Studio en Discord: controles B/A, logo de plataforma C si soporte real, imagen CANVAS-MUSIC. Solo actualizaciones necesarias; no convertir la cola en una imagen ilegible. Mantener estado disabled y etiquetas.
- Economía: saldo textual y monedas, etiquetas diferenciadas; inventario con ítems reales. Evitar un GIF por transacción.
- Modales: títulos y campos claros; mantener componentes admitidos por Discord. No ornamentar datos, nombres de comandos, etiquetas de campos o traducciones.

## Criterios de prueba
- Los 96 archivos de comandos y sus interacciones responden según permisos; revisar subcomandos reales con pruebas existentes de Testify.
- Texto, embeds, Components V2, botones, selectores, confirmaciones y links aceptan el formato correcto, no aparece `<:...>` crudo y falla seguro si falta ID.
- Visualización móvil/desktop y contraste; iconos legibles a escala real; ningún log duplicado. No mostrar marca de plataforma si no es la fuente real.
- PNG/GIF válido para aplicación (128×128 recomendado, máximo 256 KB confirmado en portal); validar bytes y formato al subir. Canvas adjuntos con layout y datos correctos. No publicar ilustraciones/banner como emoji.
- Cada evento solo aparece si el handler realmente lo soporta. Las 117 piezas E no implican 117 eventos implementados en Testify.
- Revisar locales disponibles en Testify antes de mostrar fichas L; 82 fichas no son 82 traducciones.

## Fuentes
- Testify commit fijo: https://github.com/Kkkermit/Testify/tree/3597d62c5d8faf93e557f504bcd610864499b92b
- ZIP original V6: `INDICE_PAQUETE_MAESTRO.json`, manifiestos internos, layouts; índice E y P/NX/D/X recuperados de Library.
- T: `T/OBEY_T_V7_propuestas/manifest.json`, estado proposal-pending-approval.
- Discord portal observado: 339 publicados, 1661 plazas libres; falta cotejo de los IDs uno a uno. No se han hecho cambios en GitHub ni en Discord.
