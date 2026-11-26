# V9 — Product discovery and engineering specification

Baseline commit: 25532f82a1739450aacfbb663caa22214060b8e3. Research date 2026-11-25. This is a target specification and first evidence-backed benchmark, not a completion claim. Existing V7 traceability and runtime guidance remain valid for current code. For target choices, this V9 document supersedes prior proposals for pnpm and Vite: retain npm Workspaces and adopt Turborepo; migrate existing React/Vite web to Next.js App Router + React + TypeScript, preserve Hono and Socket.IO. Preserve current functionality, migrate incrementally, no duplicate business logic.

- [Source register](sources.md): 34 sources covering 27 named products/platforms, including Discord. Public evidence, no authenticated competitor UI testing.
- [Feature matrix](feature-matrix.md): 41 requirements with baseline, permission, states, UI, acceptance and reference IDs.
- [CSV backlog](feature-matrix.csv): machine-readable version of the same matrix.
- [Public web and SEO specification](seo.md): search visibility, rendering, privacy, route migration, metadata, internationalization, content, performance and measurement.
- [Music specification](music.md): independent personal and guild player, adaptive UI, lyrics, rooms, privacy, recommendations.
- [Cross-module engineering contract](engineering.md): applies to every feature, not only tickets.

## Execution order

P0: baseline CI and coverage (last run 45735250723: 3,075 backend tests passed in 389 suites, branch coverage 71.35% vs 75%; other jobs passed; dashboard coverage not reached), security baseline, contracts, SEO and route migration design. P1: permissions, core, music voice, tickets, moderation/security, voice, community, safe economy. P2: advanced web experiences, creative, automation, analytics, backups, events, browser music behind gates. P3: social and collections expansions. Activities and HLS require separate technical/rights acceptance; they do not block stable guild playback.

## Research still required

Authenticated walkthroughs of Rythm/Kennyy/Beatra, mobile and desktop, specific command actions and permissions on authorized staging guilds; detailed audits of each remaining competitor module, tier limits, accessibility, UI states and changelogs; current dependency compatibility/license checks; actual repository gap analysis at function/test level. Every new claim needs source or explicit proposal label. Do not mark implementation done from this document.

This update is documentation-only; no dependencies, runtime code, deployment or branch configuration change.
