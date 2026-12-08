# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
FROM oven/bun:1.4.5 AS builder
WORKDIR /app
ENV HUSKY=0 CI=true NEXT_TELEMETRY_DISABLED=1
# Reuse validated RPC metadata from the .generated BuildKit cache (7-day TTL)
# and use more workers for static generation on the 8-core build host.
ENV SKIP_RPC_VALIDATION=1
ENV NEXT_BUILD_CPUS=6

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
# prebuild refreshes CCTP metadata; RPC validation is reused from the
# .generated cache when fresh, and Turbopack reuses .next/cache.
RUN --mount=type=cache,target=/app/.next/cache,sharing=locked \
    --mount=type=cache,target=/app/.generated,sharing=locked \
    bun run build

# ---------------------------------------------------------------------------
# Runtime (Next.js standalone: traced server deps only)
# ---------------------------------------------------------------------------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/scripts/migrate.mjs ./scripts/migrate.mjs

# Ensure the drizzle migrator subpath is available to the entrypoint.
COPY --from=builder /app/node_modules/drizzle-orm ./node_modules/drizzle-orm

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "server.js"]
