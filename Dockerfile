# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1 – build: install all workspaces and compile the web frontend
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# Copy manifests first for better layer caching
COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY web/package.json ./web/
RUN npm ci

# Copy the rest of the sources and build the frontend (-> web/dist)
COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2 – runtime: only the server, its deps and the built frontend
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Built single-page app (served statically by the Express server)
COPY --from=build /app/web/dist ./web/dist

# Server code + bundled CMDB schema dump (node_modules/data excluded via .dockerignore)
COPY server ./server

# Install only the server's runtime dependencies (express, cookie-parser, undici)
RUN cd server && npm install --omit=dev --no-audit --no-fund \
    && npm cache clean --force

EXPOSE 4000

# Saved connection profiles live here – mount a volume to persist them
VOLUME ["/app/server/data"]

# Basic liveness probe (the server answers /api/session even without a session)
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://localhost:4000/api/session >/dev/null 2>&1 || exit 1

CMD ["node", "server/index.js"]
