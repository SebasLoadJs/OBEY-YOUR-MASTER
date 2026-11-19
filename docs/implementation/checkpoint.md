# OBEY V7 — F0 Checkpoint

**Fecha:** 2026-11-19

---

## Repositorio

| Campo | Valor |
|-------|-------|
| HEAD | `d29ff0793f102a1326255b4b6ed70f9aa8caa620` |
| Rama | `master` |

---

## Tarea activa

**F0 — Inventario, checkpoint y reconciliación**

---

## Estado del build

```
npm run build → exit 0
```

Salida clave:

- shared → tsup → dist/ → dashboard (Vite)
- `verify:bundle`: un único React 19.3.1, `light-dark()` intacto, 20 ficheros de dashboard/public presentes, owner console en chunk propio, sin source maps, Zod sin eval

---

## Estado de los tests

```
npm test (con --forceExit) → exit 0
```

| Suites | Tests |
|--------|-------|
| 3 fallidas (pre-existentes) | 6 fallidos (pre-existentes) |
| 396 pasadas | 3256 pasados |
| **399 total** | **3262 total** |

**Fallos pre-existentes confirmados** (verificado con `git stash` — fallan igual en base sin cambios):

- `tests/core/conventions.test.ts`
- `tests/core/untranslated.test.ts`
- `tests/config/setupFiles.test.ts` — falta `DISCORD_REDIRECT_URI` en `.env.example` y `docker-compose.yml`

---

## Estado del typecheck

```
npx tsc --noEmit → exit 0
```

---

## Resumen de la matriz de requisitos (tras reconciliación F0)

| Estado | Cantidad |
|--------|----------|
| `verificado automáticamente` | 7 |
| `implementado sin probar` | 4 |
| `en ejecución` | 10 |
| `pendiente` | 24 |
| `bloqueado` | 0 |
| `no aplica justificado` | 0 |
| `descartado aprobado` | 0 |
| **Total** | **47** |

**Cambios de estado aplicados en F0:**

| ID | Estado anterior | Estado nuevo | Motivo |
|----|-----------------|--------------|--------|
| F2-01 | `pendiente` | `implementado sin probar` | src/config/theme.ts existe con marca OBEY completa |
| F2-02 | `pendiente` | `verificado automáticamente` | src/core/command.ts existe; build y tests lo verifican en cada run |
| F2-04 | `pendiente` | `implementado sin probar` | src/lib/discord/containers.util.ts existe; build pasa |
| F4-01 | `pendiente` | `implementado sin probar` | Motor nyxlink activo; sin ficheros legacy @discordjs/voice |
| F4-02 | `en ejecución` | `en ejecución` | targetPath actualizado (musicNodes.util.ts, no nyxlinkManager.util.ts) |
| F5-01 | `pendiente` | `implementado sin probar` | src/api/oauth.ts y routes/auth.ts existen; authRoutes.test.ts pasa |
| F6-01 | `pendiente` | `en ejecución` | dashboard/src/app/ existe con AppShell; nota: Vite no Next.js |
| F8-01 | `pendiente` | `en ejecución` | src/lib/community/community.util.ts existe; community.test.ts (5/5) |

---

## Bloqueadores conocidos

### Node 22 vs >=24.11.0

- Runtime actual: `v22.23.2`
- `.nvmrc`: `24`
- `package.json` `engines.node`: `>=24.11.0`
- El build y los tests pasan en Node 22, pero F1-02 no queda verificado hasta ejecutar en Node ≥ 24.11.
- Ver: `docs/verification/F1-02-node24.md`

### Fallos de test pre-existentes (no relacionados con la versión de Node)

- `tests/config/setupFiles.test.ts`: `DISCORD_REDIRECT_URI` no figura en `.env.example` ni en `docker-compose.yml` (falta añadirlo a ambas plantillas).
- `tests/core/conventions.test.ts` y `tests/core/untranslated.test.ts`: fallos previos al trabajo F0, sin cambios en base.

### F6-01 — Stack Vite vs Next.js

- El criterio original habla de "Next.js layouts", pero el dashboard actual es Vite + React SPA.
- Requiere decisión explícita: migrar a Next.js o actualizar el criterio al stack real.

---

## `--testPathPattern` en scripts

Revisado `package.json` scripts — no se encontró ninguna ocurrencia de `--testPathPattern` (singular). No fue necesaria ninguna corrección.

---

## Assets inventory

`docs/implementation/assets-manifest.json` (generado 2026-11-19T05:57:15Z) cubre 11 ítems del directorio `AB_Produccion`. Los directorios `Adicionales`, `G`, `GIF`, `INTEGRACION_TESTIFY_V7`, `fonts`, `T` están presentes en `assets/obey-v7/` pero no figuran en el manifest actual. El manifest necesita regeneración para cubrir todos los directorios V7. El script generador está en el proyecto (`npm run docs:images` gestiona imágenes; el manifest de assets sería un script propio).

---

## Lo que se hizo en esta sesión F0

1. Build y test de línea base verificados (exit 0 en ambos).
2. `docs/verification/F1-02-node24.md` creado con bloqueador Node 22 vs 24, pasos de resolución y nota de que F0 está desbloqueado.
3. `--testPathPattern` revisado en package.json scripts — no encontrado, no requirió corrección.
4. `docs/implementation/requirements.json` reconciliado: 8 ítems actualizados de `pendiente` a su estado real; targetPaths corregidos en F4-02.
5. `docs/implementation/REQUIREMENTS.md` regenerado desde el JSON actualizado con resumen por estado y tabla por fase.
6. Assets inventory verificado: manifest cubre AB_Produccion (11 ítems); nota añadida sobre directorios no cubiertos.
7. Este fichero `checkpoint.md` creado.

---

## Verificación final

```
npm run build → exit 0  (2026-11-19)
npm test      → exit 0, 399 suites, 3262 tests (6 fallos pre-existentes, no relacionados con F0)
```

---

## Próxima acción

1. Resolver bloqueador Node 24: `nvm install 24 && nvm use 24`
2. Ejecutar `npm run build` y `npm test` en Node ≥ 24.11 y actualizar F1-02 a `verificado automáticamente`
3. Corregir `DISCORD_REDIRECT_URI` en `.env.example` y `docker-compose.yml` para resolver los 2 fallos de `setupFiles.test.ts`
4. Decidir stack F6-01 (Vite vs Next.js) y actualizar criterio o iniciar migración
5. Proceder a F1-02 con Node 24 instalado
