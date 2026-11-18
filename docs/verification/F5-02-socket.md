# F5-02 · Socket.IO y revisión del reproductor

**Estado:** en curso. **Base:** rama local `feature/obey-v2-base` de la nueva base. No desplegado.

## Alcance

- Reemplazo del flujo SSE del reproductor por Socket.IO 4.8.4 sobre WebSocket.
- Autorización de sala con sesión, CSRF, blacklist, función musical y permisos de servidor del API existente.
- Snapshot inicial, difusión de estados y ticks, aislamiento entre servidores, reconexión y revalidación de acceso.
- Proxy WebSocket de Vite para desarrollo. Los controles siguen usando las rutas HTTP existentes.

## Evidencia hasta ahora

- `npx jest --runInBand --silent tests/api/musicSocket.test.ts tests/api/server.test.ts tests/api/musicRoutes.test.ts`: 3 suites y 24 pruebas aprobadas.
- `npx jest --config dashboard/jest.config.ts --runInBand --silent dashboard/src/features/music/MusicPage.test.tsx`: 3 pruebas aprobadas.
- `npm run typecheck`: aprobado para bot y dashboard.
- ESLint de los archivos de la integración: aprobado.

## Pendiente para aceptación

- `npm run check` y `npm run build` completos después del cambio.
- Prueba en navegador real con proxy WebSocket y sesión de prueba.
- Reproducción en dos servidores Discord de staging, cierre de sesión, revocación de permisos y recuperación tras reinicio.
- Revisar migración de datos, resto de módulos y rollback antes de producción.

## Reversión

Restaurar el flujo de eventos anterior y las dependencias previas en este checkout. El bot de producción anterior permanece separado.
