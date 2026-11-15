FROM node:22.23.4-slim AS runtime

RUN apt-get update && apt-get install -y \
    build-essential pkg-config libcairo2-dev libpango1.0-dev \
    libjpeg-dev libgif-dev librsvg2-dev python3 util-linux \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
RUN chown -R node:node /app
USER node
CMD ["node", "index.js"]
