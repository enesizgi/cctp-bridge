# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM oven/bun:1.3.14 AS builder
WORKDIR /app
ENV HUSKY=0 CI=true NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* values are inlined at build time. In Coolify, mark these
# environment variables as "Build Variable" so they reach the build stage.
ARG NEXT_PUBLIC_BRIDGEKIT_ENV=testnet
ARG NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
# Used only while validating public RPC CORS headers during the build.
ARG CORS_ORIGIN=https://cctp.io
ENV NEXT_PUBLIC_BRIDGEKIT_ENV=${NEXT_PUBLIC_BRIDGEKIT_ENV}
ENV NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=${NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID}
ENV CORS_ORIGIN=${CORS_ORIGIN}

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile

COPY . .
# prebuild refreshes CCTP metadata and validates RPC endpoints.
RUN --mount=type=cache,target=/app/.next/cache,sharing=locked \
    bun run build

# ---------------------------------------------------------------------------
# Runtime
# ---------------------------------------------------------------------------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Full node_modules keeps drizzle-kit available for the entrypoint migration.
# Single-server deployment; storage is a Docker volume, not a cluster.
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/.generated ./.generated
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json /app/bun.lock ./
COPY --from=builder /app/next.config.js ./
COPY --from=builder /app/drizzle.config.ts ./
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/lib/db/schema.ts ./lib/db/schema.ts

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["./node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
