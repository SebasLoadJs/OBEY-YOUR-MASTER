---
name: obey-discord-engineering
description: Implementa y audita comandos, eventos, interacciones, permisos, moderación y comunidad de OBEY con Discord.js. Usar en F03-F05 y F10.
---

# obey-discord-engineering

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Verificar versión real de Discord.js y API oficial. Localizar registros de comandos, listeners, intents, partials y scopes; evitar handlers duplicados.
2. Validar permisos de usuario y bot, jerarquía de roles, propiedad de recursos y ámbito de guild tanto en comandos como botones/modales. Aplicar defer/reply según tiempos y evitar doble respuesta.
3. Diseñar mensajes consistentes con recursos aprobados de OBEY: emojis propios existentes, localización, feedback, errores seguros, componentes accesibles y fallback para assets faltantes. No inventar IDs.
4. Probar permisos denegados, guild incorrecta, DM, interacciones expiradas, límites, concurrencia, duplicados y errores Discord. No usar cuentas personales, self-bots o evadir límites.
5. Validar registro en guild de prueba autorizada cuando sea posible; documentar lo que solo está cubierto por mocks.
