# OBEY V7 — Checkpoint

**Fecha:** 2026-11-19

---

## Repositorio

| Campo                 | Valor                                      |
| --------------------- | ------------------------------------------ |
| HEAD                  | `001f49a1b5e737c14ddca1e314a2467f39ca7109` |
| Rama                  | `master`                                   |
| Cambios sin commitear | Sí (árbol de trabajo; ver abajo)           |

---

## Entorno

| Dato     | Valor                              |
| -------- | ---------------------------------- |
| nvm      | `0.40.3` en `$HOME/.nvm`           |
| Node     | `v24.22.3` (alias `default -> 24`) |
| npm      | `11.19.1`                          |
| `.nvmrc` | `24`                               |

---

## Estado del build

```
npm run build → exit 0   (Node v24.22.3)
```

Salida clave de `verify:bundle`:

- shared → tsup → dist/ → dashboard (Vite)
- Un único React 19.3.1
- `light-dark()` intacto
- 20 ficheros de `dashboard/public` presentes
- Owner console en chunk propio, cargado bajo demanda
- Sin source maps
- Zod sin `eval`

---

## Estado de los tests

```
npm test → exit 0   (Node v24.22.3)
```

| Suites      | Tests        |
| ----------- | ------------ |
| 595 pasadas | 4347 pasados |
| 0 fallidas  | 0 fallidos   |

Los 3 fallos pre-existentes registrados en el checkpoint anterior (`conventions.test.ts`, `untranslated.test.ts`, `setupFiles.test.ts`) están resueltos:

- `conventions.test.ts`: `src/lib/community/index.ts` creado y reexportado desde `src/lib/index.ts`.
- `untranslated.test.ts`: i18n real en componentes de música y site (`studio.*`, `site.platform.*`), sin usar la lista `ALLOWED` para ocultar copia.
- `setupFiles.test.ts`: `DISCORD_REDIRECT_URI` añadido a `.env.development.example`, `docker-compose.yml` y validado en `scripts/setupEnv.ts`.

---

## Estado del typecheck

```
npm run typecheck → exit 0   (raíz + workspace @testify/dashboard)
```

---

## Trabajo de i18n completado en esta sesión

- 9 componentes de música convertidos a `studio.*` (PlayerDock, TrackSearchView, QueueView, LyricsView, LivePlayerCard, NowPlayingSidePanel, DiscoveryView, AudioNodesView, StudioSidebar).
- `PlatformShowcase.tsx` convertido a `site.platform.*`.
- 123 claves `studio.*` (filtros, dock, búsqueda, cola, letras, live, panel lateral, descubrimiento, nodos, sidebar) más `site.platform.*` añadidas a los 8 idiomas (`en, de, es, fr, it, nl, ru, ja`) con traducciones reales y placeholders coherentes.
- `locales.test.ts` (39/39) y `untranslated.test.ts` (2/2) verdes.
- Colisión de nombres accesibles detectada al traducir PlayerDock: el botón de pausa del dock ahora usa "Pause playback"/"Resume playback" (`studio.dock.pausePlayback`/`resumePlayback`) para distinguirse del control de la tarjeta.

---

## Resumen de la matriz de requisitos

| Estado                       | Cantidad |
| ---------------------------- | -------- |
| `verificado automáticamente` | 9        |
| `implementado sin probar`    | 4        |
| `en ejecución`               | 8        |
| `pendiente`                  | 26       |
| `bloqueado`                  | 0        |
| `no aplica justificado`      | 0        |
| `descartado aprobado`        | 0        |
| **Total**                    | **47**   |

Cambios aplicados en esta sesión:

| ID    | Estado anterior | Estado nuevo                 | Motivo                                                                                        |
| ----- | --------------- | ---------------------------- | --------------------------------------------------------------------------------------------- |
| F1-02 | `en ejecución`  | `verificado automáticamente` | Node v24.22.3 vía nvm: typecheck, build y 4347 tests verdes                                   |
| F6-02 | `en ejecución`  | `verificado automáticamente` | @tanstack/react-virtual y @floating-ui/react ya conectados; tokens y a11y cubiertos por tests |

---

## Bloqueadores conocidos

Ninguno por versión de Node. Queda abierta la decisión de stack para F6-01:

### F6-01 — Stack Vite vs Next.js

- El criterio original habla de "Next.js layouts", pero el dashboard actual es Vite + React SPA.
- Requiere decisión explícita: migrar a Next.js o actualizar el criterio al stack real.
- Ver `docs/implementation/requirements.json` (F6-01).

---

## Verificación final

```
npm run typecheck → exit 0
npm run build     → exit 0
npm test          → exit 0, 595 suites, 4347 tests (2026-11-19, Node v24.22.3)
```

---

## Próxima acción

1. Decidir stack F6-01 (Vite vs Next.js) y actualizar criterio o iniciar migración.
2. Continuar con los requisitos `pendiente` / `en ejecución` de la matriz.
3. Regenerar `assets-manifest.json` para cubrir los directorios V7 restantes (Adicionales, G, GIF, INTEGRACION_TESTIFY_V7, fonts, T).
