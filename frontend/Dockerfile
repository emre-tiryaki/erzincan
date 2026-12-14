# Build context: repo root (docker compose sets it). The frontend imports shared/ and planner/src/.
FROM node:22-alpine AS build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
# Cache mount keeps downloaded packages between builds, so a lockfile change does not refetch everything.
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY shared /app/shared
COPY planner/src /app/planner/src
COPY frontend ./
ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL
# Only vite build: tsc -b also checks the test helpers, which need the backend's packages. CI runs the typecheck.
RUN npx vite build

FROM nginx:alpine
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
