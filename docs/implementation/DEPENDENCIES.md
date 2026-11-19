# OBEY V7 — Matriz de Disposición de Dependencias

Total de entradas clasificadas: **35**.

| Biblioteca / Tecnología | Capa | Workspace | Versión | Disposición | Notas |
|---|---|---|---|---|---|
| next | Base | apps/web (planned) | `not_installed` | `adoptar cuando se implemente F6-01` | Target App Router shell; Vite+React Router currently serves dashboard/ |
| react / react-dom | Base | dashboard | `19.3.1` | `presente` | React 19.3.1 verified single copy in bundle |
| tailwindcss | Base | dashboard | `4.3.5` | `presente` | Tailwind CSS v4 active |
| shadcn/ui | Base | dashboard | `radix/cva primitives` | `reutilizar` | Accessible primitives + class-variance-authority in dashboard/src/components/ |
| Once UI / React Bits / Magic UI / Aceternity UI | Catálogos | dashboard | `source-catalogs` | `adoptar cuando se implemente X` | Selective component adaptation only; not npm packages to bulk-install |
| framer-motion | Movimiento | dashboard | `14.14.0` | `presente` | Active in StudioSidebar.tsx & LivePlayerCard.tsx; respects prefers-reduced-motion |
| Motion Primitives / Rive / Lottie | Movimiento | dashboard | `none` | `opcional diferida` | Adopt only where specialized vector/mascot motion is justified |
| Three.js / React Three Fiber / Drei | 3D | activity | `none` | `adoptar cuando se implemente F9-01` | Lazy-loaded Activity/3D scenes with 2D fallback |
| zustand | Estado | dashboard | `5.1.0` | `presente` | Wired in dashboard/src/features/music/useMusicStudioStore.ts |
| @tanstack/react-query | Estado | dashboard | `5.107.1` | `presente` | Server API cache across all dashboard features |
| @dnd-kit/core + sortable + utilities | Interacción | dashboard | `6.3.1` | `presente` | Wired in dashboard/src/features/music/components/QueueView.tsx |
| cmdk | Interacción | dashboard | `1.1.1` | `presente` | Wired in dashboard/src/features/search/QuickSearch.tsx |
| vaul | Interacción | dashboard | `1.1.2` | `presente` | Wired in dashboard/src/app/layout/MobileNav.tsx |
| embla-carousel-react | Interacción | dashboard | `8.6.0` | `presente` | Wired in dashboard/src/features/music/components/DiscoveryView.tsx |
| @floating-ui/react | Interacción | dashboard | `0.27.20` | `presente` | Wired in dashboard/src/components/primitives/Tooltip.tsx |
| recharts | Gráficos | dashboard | `3.11.0` | `presente` | Wired in ActivityChart.tsx, HoursChart.tsx, AudioNodesView.tsx |
| WaveSurfer | Gráficos | dashboard | `none` | `adoptar cuando se implemente F9-02` | Authorized PCM/audio waveform only when web audio access is permitted |
| React Konva | Gráficos | dashboard | `none` | `adoptar cuando se implemente F8-02` | Interactive Card Studio layer editor (/studio/cards) |
| lucide-react | UI auxiliar | dashboard | `1.71.0` | `presente` | Primary icon library |
| Iconify / Twemoji | UI auxiliar | dashboard | `none` | `opcional diferida` | Discord custom emojis use OBEY semantic registry in src/config/theme.ts |
| sonner | UI auxiliar | dashboard | `2.0.8` | `presente` | Mounted in dashboard/src/main.tsx |
| react-hook-form + @hookform/resolvers | Formularios y datos | dashboard | `7.92.0` | `presente` | Wired in dashboard/src/features/welcome/components/MessageEditor.tsx |
| zod | Formularios y datos | root + dashboard | `4.6.7` | `presente` | Shared contracts and form validation |
| @tanstack/react-table | Formularios y datos | dashboard | `9.3.1` | `presente` | Wired in dashboard/src/features/cases/CasesPage.tsx |
| @tanstack/react-virtual | Formularios y datos | dashboard | `3.14.26` | `presente` | Wired in dashboard/src/features/members/components/DirectoryTab.tsx |
| Tiptap | Formularios y datos | dashboard | `none` | `opcional diferida` | Adopt if rich-text announcement/docs editor is added |
| React Grid Layout / Howler.js / PartyKit | Opcionales | dashboard | `none` | `opcional diferida` | Must not duplicate Socket.IO or Discord audio |
| i18next / react-i18next | Idiomas y calidad | dashboard | `26.7.2` | `presente` | 8 locales verified via locales.test.ts; next-intl adapter at Next.js migration |
| Storybook / Playwright | Idiomas y calidad | dashboard | `none` | `adoptar cuando se implemente F10-01` | Component catalog & real-browser E2E gates |
| nyxlink | Audio Core | root | `0.1.0-dev.2` | `presente` | Authoritative Discord audio client (MUSIC_NODES_JSON) |
| @discordjs/voice | Audio Legacy | root | `0.19.2` | `reemplazar` | Only in musicSession.util.ts fallback/test; retire on F4-01 completion |
| hono + @hono/node-server | API | root | `4.13.17` | `presente` | HTTP API + dashboard static serving |
| socket.io | Realtime | root | `4.8.4` | `presente` | Authenticated player:state and player:tick |
| mongoose | Database | root | `8.24.8` | `presente` | MongoDB ODM (59 models, 55 repositories) |
| discord.js | Bot Core | root | `14.28.1` | `presente` | Discord Gateway & Components V2 |
