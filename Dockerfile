# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# School-Connect — production image.
#   Build:  docker build -t school-connect .
#   Run:    docker run --env-file .env -p 3000:3000 school-connect
# Multi-stage: dev dependencies + Vite build happen in `build`; the runtime
# image ships only production node_modules and the compiled output.
# ---------------------------------------------------------------------------

# ---- build stage ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# vite build (client → dist/) + esbuild (server.ts → dist/server.cjs)
RUN npm run build

# ---- runtime stage ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 3000
# Run as the unprivileged `node` user (security hardening).
USER node
# server.cjs resolves static files from process.cwd()/dist — WORKDIR is /app.
CMD ["node", "dist/server.cjs"]
