# Public web, technical SEO and organic discovery

Research date: 2026-11-25. Target specification for the Next.js migration, not a deployed SEO audit. Baseline 5b9b0d5bf96c37fb1698dd5192499ee591ef0437. The domain, host, Search Console ownership and live index status are not yet verified. SEO is a core reason for Next.js + React; npm Workspaces, Turborepo, Hono and Socket.IO remain the target architecture. Google decides indexing/rankings and presentation.

## Baseline evidence

- dashboard/index.html: initial title Dashboard; root container empty before JS; no static description; favicon, manifest and fonts exist.
- dashboard/public/robots.txt: allows /$, /docs, /source-code$, /terms, /privacy; Disallow: /. This may block JS/CSS/images and other public URLs; inspect deployed routing and HTTP responses before changing it.
- dashboard/public/manifest.webmanifest: 192/512 icons, browser display; no site name in manifest. Existing 180px apple-touch icon and favicon exist; visual identity not inspected.
- dashboard/src/routes.tsx: public landing, docs and legal; /status and /appearance use ReaderShell; /guilds/:guildId etc authenticated; old guild music path redirects to /music/:guildId. /music is already meaningful: DO NOT reuse it for public marketing until legacy URLs have a migration map. No sitemap found in inspected tree. No claim about live meta tags injected by client-side code.

## Public information architecture

One canonical host (domain TBD), public route group plus authenticated layouts. Use public /features/music, /features/tickets, /features/moderation, /features/security, /features/leveling, /features/economy, /features/voice, /features/giveaways, /features/automation; /, /features, /commands, /docs, /docs/guides/[articleId], /blog/[slug], /changelog, /status (public safe summary), /terms, /privacy. Music Studio marketing may use /features/music or /music-studio; preserve existing /music routes until explicitly mapped. /player, /library, /rooms, /dashboard, /operations, /creative, /account and auth callbacks are not indexable. Search/filter/UTM variants canonicalize only where genuinely equivalent; no index of internal search results. Public profiles and playlists opt-in, rights/consent and actual unique value required; artist/album/track pages only when licensed metadata and sufficient original value exist. No public room tokens, guild IDs, transcript URLs, internal stats or secrets in sitemap/OG/schema.

For existing URLs keep path if possible; map changed public paths to equivalent destination with permanent server 301/308; no blanket redirect to home. Keep private bookmarks/auth guards and validate old OAuth callbacks separately. Stage behind access control; clear temporary noindex on production public pages before launch. A missing route returns 404, genuinely removed 404/410, auth/permission errors appropriate HTTP; avoid SPA soft-404.

## Rendering, metadata and indexing

Public pages should provide useful main text, headings, navigation and metadata in initial HTML. Static/pre-rendered for marketing and docs; time-based or on-demand revalidation when content changes; dynamic SSR for legitimate public data, no personal state cached/shared. Client components for interactions; expensive music visualizers, shaders, Rive and 3D only on relevant routes; non-JS content and accessible fallbacks. Use built-in Next Metadata API, metadataBase from validated public URL, unique title/description/canonical, og:title/description/url/image, twitter card, favicon/icon/apple-icon, manifest, sitemap.ts, robots.ts. Generate OG cards in code with logo and page data, not manual art per route. Self-reference canonical; sitemap published canonical indexable 200 pages only; lastmod real change date; split if scale requires. robots rules allow public CSS/JS/image fetching, do not use as privacy control. Auth protects private pages and API; noindex on publicly reachable non-indexable pages and appropriate X-Robots-Tag for non-HTML where needed; avoid blocking crawl of URLs where Google must read noindex. No private content served to bots. Staging authenticated. SSR auth scope and cache isolation tested.

Structured data: WebSite site name on homepage, Organization with truthful entity/logo, BreadcrumbList for relevant navigation; SoftwareApplication only when page meets applicable Google eligibility and required properties are genuine (no fabricated stars, reviews, prices). Article/BlogPosting on actual articles. MusicRecording/MusicAlbum may describe relevant licensed pages semantically but no promise of music rich result. Escape JSON-LD safely, never interpolate untrusted scripts. Validate with Rich Results Test and Schema Markup Validator; don't guarantee enhancements.

Localization: initial Spanish and English proposed; verify demand and translation capacity before more. Distinct crawlable language URLs, reciprocal hreflang including self and x-default where appropriate, same-language self canonical, correct lang and translation of titles/links. No auto-forced locale redirects. Existing localization should be reused; choose final URL policy after inventory.

## Content and acquisition

Proposed search intents, not measured keyword volumes: Discord music bot, Discord ticket bot, anti-raid bot, leveling bot, temporary voice channels, giveaways, moderation, multipurpose bot; Spanish equivalents. Map one primary useful page per intent. Publish genuine features, examples, screenshots, onboarding, FAQ as user aid (no assumption FAQ rich result), docs generated from actual command registry where appropriate, changelog and comparisons with verifiable facts and dates. No mass-produced thin pages, copied lyrics/catalogues, fake reviews, unsupported comparisons, paid link schemes or keyword stuffing. Internal navigation from landing -> feature -> guide -> invite; use descriptive links, accessible content and a real invitation flow. Earn relevant mentions through legitimate bot directories, documentation, release announcements, community feedback and useful resources. Measure actual demand in Search Console/keyword research, not fabricated estimates. Google AI Overviews/AI Mode: same Search Essentials and people-first content, no special AI markup guaranteed. Optional Bing Webmaster Tools and IndexNow only where supported, not Google Indexing API for ordinary pages.

## Performance and measurement

Core Web Vitals targets (field p75): LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1. Measure mobile and desktop separately; lab Lighthouse CI is a regression tool, not field proof or ranking guarantee. Use next/image with dimensions and responsive sizes, preload only critical assets, next/font or approved self-hosted WOFF2, CDN/cache for public immutable assets, compression, lazy-load below fold and dynamic-import expensive visuals. Respect prefers-reduced-motion, semantic HTML, focus and keyboard navigation. Never cache authenticated Hono API responses or private Next.js rendered data publicly. Cloudflare optional; test bots, SSL, cache bypass and invalidation before enabling. Use bundle analyzer; set route budgets after baseline measurements, avoid speculative exact bundle targets.

After domain is confirmed, verify Search Console property (DNS TXT with authorized owner), submit sitemap, inspect sample URLs, review indexing/crawl reports and field metrics. Optional GA4 or privacy-aware analytics, collect only necessary consent-aware events: feature CTA, invite click, authorized guild install (backend-confirmed), first successful setup and retention. No raw Discord IDs, user tokens, private URLs or song history to marketing analytics. Track query impressions, organic clicks, CTR, indexing and qualified installs; establish baseline and compare periods. No guarantee of rank. Site name and favicon display are Google decisions.

## Launch acceptance

SEO-01 through SEO-08 in feature matrix. Automated checks: fetch HTML and headers without JS, unique title and description, canonical, valid JSON-LD, sitemap URL responses, robots allow assets, no private route exposure, real status codes, old redirects, language alternates and share previews; tests include two users to detect cache leakage. Browser tests: mobile, accessibility, reduced motion and public rendering. Lighthouse CI and field measurement after deployment. Manual checks: Search Console verification, sitemap submitted, sample URL inspection, no staging indexing, canonical host HTTPS and production robots. Record results in docs/verification; no claim of indexed pages before Search Console evidence.

## Primary references

- S01: [Next.js Metadata and OG images](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [metadata files](https://nextjs.org/docs/app/api-reference/file-conventions/metadata).
- S02: [Google SEO starter guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
- S03: [JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).
- S04: [Next.js sitemap](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap), [robots](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots).
- S05: [Google technical SEO](https://developers.google.com/search/docs/fundamentals/get-started).
- S06: [Google site names](https://developers.google.com/search/docs/appearance/site-names), [favicon](https://developers.google.com/search/docs/appearance/favicon-in-search).
- S07: [Next.js JSON-LD](https://nextjs.org/docs/app/guides/json-ld), [Google structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).
- S08: [Google software app](https://developers.google.com/search/docs/appearance/structured-data/software-app), [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization), [Breadcrumbs](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb).
- S09: [Next.js internationalization](https://nextjs.org/docs/app/guides/internationalization).
- S10: [Google spam policies](https://developers.google.com/search/docs/essentials/spam-policies), [AI features](https://developers.google.com/search/docs/appearance/ai-features).
- S11: [Google site migration](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes).
- S12: [Google redirects](https://developers.google.com/search/docs/crawling-indexing/301-redirects).
- S13: [Core Web Vitals and Search](https://developers.google.com/search/docs/appearance/core-web-vitals), [Web Vitals](https://web.dev/articles/vitals).
- S14: [Next.js production checklist](https://nextjs.org/docs/app/guides/production-checklist).
- S15: [Google Search Central](https://developers.google.com/search/docs), [Search Console](https://search.google.com/search-console/about).

Decisions are target requirements. No live deployment, domain setup, index request or analytics connection has been performed.
