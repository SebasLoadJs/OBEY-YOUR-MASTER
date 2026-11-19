# F6-02 · Integración de librerías web V7 y Canvas V6 en dashboard

**Estado:** en ejecución (slices 1–6 verificados automáticamente; pendiente transición final Next.js).
**Commit base:** `fb1b13712b5eb3851b909b94fb6aeb8957805049` (rama local `master`, sin commits ni push realizados).

## Archivos modificados o creados

- `AGENTS.md`: actualizada identidad a OBEY sobre núcleo Testify v2.4.4 y enlaces a `docs/plan-v7/` y `docs/implementation/REQUIREMENTS.md`.
- `docs/implementation/requirements.json` y `docs/implementation/REQUIREMENTS.md`: matriz de trazabilidad con las 44 tareas de `docs/plan-v7/07_BACKLOG.csv` + `DEP-WEB-01`, `ASSET-V7-01` y `COMM-01` (47 requisitos).
- `dashboard/src/features/search/QuickSearch.tsx`: migrado a `cmdk` (`Command`, `Command.Input`, `Command.List`, `Command.Empty`, `Command.Item`).
- `dashboard/src/app/layout/MobileNav.tsx` y `dashboard/src/test/setup.ts`: migrado a `vaul` (`Drawer.Root`) con polyfills JSDOM.
- `dashboard/src/features/insights/components/ActivityChart.tsx` y `HoursChart.tsx`: migrados a `recharts`.
- `dashboard/src/features/cases/CasesPage.tsx` y `dashboard/jest.config.ts`: tabla ordenable con `@tanstack/react-table` v9 (`useTable`, `rowSortingFeature`).
- `dashboard/src/features/welcome/components/MessageEditor.tsx` y `GreetingPreview.tsx` + `dashboard/public/canvas/{welcome,farewell}_base.png`: validación con `react-hook-form` + `zod` y vista previa en vivo Canvas V6 (`1772×886`).
- `dashboard/src/features/music/useMusicStudioStore.ts`, `LivePlayerCard.tsx` y `DiscoveryView.tsx`: estado UI con `zustand` y carrusel con `embla-carousel-react`.
- `dashboard/src/components/primitives/Tooltip.tsx`: migrado de `tippy.js` a `@floating-ui/react`.

## Evidencia ejecutada

- `npx jest -c dashboard/jest.config.ts QuickSearch.test.tsx`: exit 0 (6/6 pasaron).
- `npx jest -c dashboard/jest.config.ts AppShell.test.tsx`: exit 0 (19/19 pasaron).
- `npx jest -c dashboard/jest.config.ts InsightsPage.test.tsx radius.test.ts spacing.test.ts voice.test.ts`: exit 0 (13/13 pasaron).
- `npx jest -c dashboard/jest.config.ts CasesPage.test.tsx radius.test.ts spacing.test.ts voice.test.ts`: exit 0 (13/13 pasaron).
- `npx jest -c dashboard/jest.config.ts WelcomePage.test.tsx radius.test.ts spacing.test.ts voice.test.ts`: exit 0 (25/25 pasaron).
- `npx jest -c dashboard/jest.config.ts MusicPage.test.tsx radius.test.ts spacing.test.ts voice.test.ts`: exit 0 (13/13 pasaron).
- `npx jest -c dashboard/jest.config.ts Tooltip.test.tsx radius.test.ts spacing.test.ts voice.test.ts`: exit 0 (17/17 pasaron).
- `npm run typecheck && npm run build:dashboard`: exit 0 (`verify:bundle` confirmó 1 copia de React `19.3.1`, `light-dark()` intacto y 20 archivos de `dashboard/public`).

## Pendiente para aceptación del módulo

- Integrar `@tanstack/react-virtual` en listas extensas y completar evaluación de opcionales (`WaveSurfer`, `React Konva`, `Tiptap`, `Three.js`).
- Ejecutar `npm run check` completo en entorno Node `>=24.11.0` y pruebas E2E en navegador real.

## Reversión

`git checkout -- dashboard/ AGENTS.md` (conservando `docs/` si se desea) y reconstruir con `npm run build:dashboard`.
