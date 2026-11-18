# OBEY Your Master · Plan maestro V7

**Fecha:** 2026-11-16 · **Estado:** dirección aprobada; plan de ingeniería, no implementación ejecutada.

## Decisión

**Decisión confirmada por el usuario:** Testify v2 es el nuevo núcleo de OBEY. No se realizará una competencia A/B entre bases. Se parte de Testify y se recuperan selectivamente música, datos, funcionalidades, materiales y frontend útil de OBEY. El bot anterior permanece intacto hasta la aceptación de la nueva versión.

JavaScript y TypeScript son los únicos lenguajes de programación de aplicación autorizados (incluidos JSX/TSX). JSON, CSS, Markdown, YAML y configuración de infraestructura no constituyen lenguajes adicionales de aplicación. No introducir otros runtimes de aplicación; Lavalink y NodeLink permanecen dependencias externas. No convertir JS funcional a TS por estética. Los controles de compatibilidad son pruebas, no una nueva decisión sobre la base.

La web se inspira en Beatra, Kennyy, Rythm y Spotify; Rostra orienta la organización modular. Preservar identidad Wild Joker y materiales V6 aprobados. Next.js existente y Hono son las opciones aprobadas.

## Fuentes verificadas

- OBEY `master`: [`680ec0ceefc24bde1b4a5670721d518f9188630f`](https://github.com/SebasLoadJs/OBEY-YOUR-MASTER/tree/680ec0ceefc24bde1b4a5670721d518f9188630f). Repositorio privado; se leyeron árbol, manifiestos y documentos.
- Testify v2.4.4 `main`: [`3597d62c5d8faf93e557f504bcd610864499b92b`](https://github.com/Kkkermit/Testify/tree/3597d62c5d8faf93e557f504bcd610864499b92b). Se inspeccionaron árbol, manifiestos, licencia y cargador. MIT en esa revisión; conservar copyright y verificar recursos por separado.
- OBEY: `docs/PLAN_GENERAL_BOT_WEB_2026-11-15.md`, `OBEY_Plan_Completo_Rediseno_Web.md`, `docs/MUSIC_STUDIO_DIRECTION.md`, `services/music/manifest.js`, `assets/obey/production/catalog.json`, `THIRD_PARTY_NOTICES.md`.
- Referencias de producto: [Beatra](https://beatra.app/), [Kennyy](https://kennyy.com.br/), [Rythm](https://rythm.fm/), [Spotify](https://open.spotify.com/), [Rostra](https://github.com/AstorisTheBrave/Rostra). Son referencias, no dependencias ni evidencia de un clon autorizado.

## Cómo leer y ejecutar el paquete

| Documento                                                   | Resultado                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------ |
| [01 — Inventario y migración](01_MIGRACION.md)              | Mapa de equivalencia, prioridades y protección de datos            |
| [02 — Arquitectura](02_ARQUITECTURA.md)                     | Monorepo, módulos, contratos, API, tiempo real y nomenclatura      |
| [03 — Experiencia web y sistema visual](03_WEB_Y_DISENO.md) | Páginas, comportamiento, componentes y librerías                   |
| [04 — Música y plataforma social](04_MUSICA.md)             | NyxLink, catálogo, sesiones, biblioteca y reproducción autorizada  |
| [05 — Pruebas y ejecución](05_EJECUCION.md)                 | Fases, pruebas, criterios de salida, despliegue y reversión        |
| [06 — Prompt de ejecución](06_PROMPT_IA.md)                 | Instrucciones para IA de código con límites y formato de evidencia |
| [07 — Backlog](07_BACKLOG.csv)                              | Tareas trazables con dependencias y aceptación                     |

## Límites

No se ejecutaron pruebas, despliegues, migraciones de base ni cambios en GitHub. La rama `master` actual contiene 1.904 entradas en el árbol; se localizaron tres archivos `test/*.test.js`. En Testify se localizaron 462 rutas con sufijo `.test.js`/`.test.ts`; no equivale a cantidad de casos aprobados. La versión desplegada de OBEY, la integridad de los binarios V6, las condiciones de las fuentes musicales y los flujos autenticados de las referencias requieren validación. No se verificó disponibilidad de Redis en producción. La arquitectura y criterios numéricos de este paquete son propuestas, no resultados de pruebas.

**No iniciar un reemplazo integral antes de completar P0–P1.**
