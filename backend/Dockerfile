# Build context: repo root (docker compose sets it). The backend imports planner/ and shared/.
FROM node:22-alpine
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund
COPY shared /app/shared
COPY planner/src /app/planner/src
COPY backend/src ./src
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
# Node 22 runs the TypeScript sources directly, as `npm run dev` does.
CMD ["node", "src/server.ts"]
