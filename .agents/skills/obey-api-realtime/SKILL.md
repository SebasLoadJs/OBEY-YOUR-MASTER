---
name: obey-api-realtime
description: Diseña y audita Hono, OAuth Discord, contratos REST/Socket.IO, validación y autorización multitenant de OBEY. Usar en F07, F09 y F10.
---

# obey-api-realtime

Leer el plan maestro activo y las instrucciones del repositorio antes de actuar. Aplicar solo al alcance correspondiente.

1. Inventariar rutas y consumidores reales. Mantener tipos y esquemas runtime compartidos; comprobar API y middleware de la versión instalada.
2. Aplicar autenticación, OAuth state y controles CSRF/PKCE cuando correspondan, sesiones seguras, validación de entrada y salida, rate limits y errores sin secretos. No confiar en IDs de guild recibidos del cliente.
3. Autorizar cada acción y suscripción Socket.IO en el servidor; separar guilds, renovar permisos, manejar reconexiones, orden de eventos, versiones y backpressure. Nunca exponer un shell operativo público.
4. Probar contratos, errores, acceso cruzado entre servidores, sesiones revocadas, permisos cambiados y eventos duplicados. Registrar compatibilidad con bot y dashboard.
5. Documentar endpoints y eventos que existan realmente; mantener cambios compatibles o migraciones explícitas.
