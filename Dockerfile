# syntax=docker/dockerfile:1

# OBEY — Discord bot and web dashboard in one Node process.

ARG NODE_VERSION=24-bookworm-slim

# ── Build ───────────────────────────────────────────────────────────────────────
# Everything this stage hands on is JavaScript and CSS, so it runs on the builder's own platform even for an arm64 image.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION} AS build
WORKDIR /app

# `prepare` runs husky, which needs a .git this context does not carry — and an install
# script is not something a build should run unreviewed. `build:shared` is invoked below.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY dashboard/package.json ./dashboard/
# NyxLink is installed from this vendored tarball so the patched autoplay ships with the image.
COPY vendor ./vendor
RUN npm ci --ignore-scripts

COPY tsconfig.json tsup.config.ts ./
COPY scripts ./scripts
COPY assets ./assets
COPY src ./src
COPY shared ./shared
# COPY merges rather than replaces, which this depends on: the install above puts React 19 in
# dashboard/node_modules while the root holds 18, and losing it would build a page that cannot mount.
COPY dashboard ./dashboard
# The website's docs are read from these at build time, so the page describes the code it ships with.
COPY README.md AGENTS.md .env.example ./
COPY docs ./docs

# shared first: both the bot and the SPA import it, and tsx reads its built dist rather than its source.
RUN npm run build:shared && npm run build:bot && npm run build:dashboard

# ── Runtime ─────────────────────────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS runtime
WORKDIR /app
ENV NODE_ENV=production

# Cards use the bundled artwork and fonts, with system fallbacks for emoji and CJK glyphs.
# NyxLink delegates playback to external Lavalink/NodeLink nodes; this image needs no local audio transcoder.
RUN apt-get update \
	&& apt-get install --no-install-recommends -y fonts-dejavu-core fonts-noto-color-emoji fonts-wqy-zenhei ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

# The dashboard workspace is build-time only: at runtime the API serves its compiled assets as
# static files, so its React tree never has to be installed.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY dashboard/package.json ./dashboard/
COPY vendor ./vendor
RUN npm ci --omit=dev --ignore-scripts --workspace @testify/shared --include-workspace-root \
	&& npm cache clean --force

COPY --from=build /app/dist ./dist
COPY --from=build /app/shared/dist ./shared/dist
COPY --from=build /app/dashboard/dist ./dashboard/dist
COPY --from=build /app/assets ./assets

# `dist/api` resolves the SPA at ../../dashboard/dist, so the two must keep this layout.
USER node
EXPOSE 3000
# Asks the bot's own /api/health from inside the container; the start period covers connecting to Discord.
HEALTHCHECK --interval=30s --timeout=10s --start-period=2m --retries=3 CMD ["node", "dist/healthcheck.js"]
CMD ["node", "dist/index.js"]
