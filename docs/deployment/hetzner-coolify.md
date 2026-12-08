# Deploying to Hetzner with Coolify

The app is a Next.js server application. It needs:

- a Node runtime for the Next.js standalone server (Dockerfile in repo root),
- the API routes (`/api/fees/standard`, `/api/events/burn`, `/api/sui-grpc/*`),
- a libSQL/SQLite database (Turso or a mounted file).

Docker and Coolify (4.7.x) are already available on the server.

## 1. Put the code on GitHub

Coolify deploys from Git. Push the branch you want to deploy, e.g.:

```bash
git checkout -b deploy/hetzner
git add -A
git commit -m "feat(sui): add Sui support and deployment files"
git push -u origin deploy/hetzner
```

## 2. Create the Coolify application

1. Coolify → **+ New Resource** → **Application**
2. Source: **GitHub** → repository `enesizgi/cctp-bridge`
3. Branch: `deploy/hetzner` (or `main`)
4. Build pack: **Dockerfile**
5. Base directory: `/`
6. Dockerfile location: `/Dockerfile`
7. Port: `3000`
8. Domain: e.g. `https://cctp.example.com` (Coolify/Traefik issues the TLS cert)

## 3. Environment variables

### Build-time (must be marked "Build Variable" in Coolify)

These are inlined into the client/server bundles during `next build`:

| Variable | Example | Notes |
|---|---|---|
| `NEXT_PUBLIC_BRIDGEKIT_ENV` | `testnet` or `mainnet` | Selects the chain set and Iris host |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | from cloud.walletconnect.com | RainbowKit EVM wallet modal |

> Changing these requires a **rebuild**, not just a restart.

### Runtime

| Variable | Example | Notes |
|---|---|---|
| `TURSO_DATABASE_URL` | `file:/data/cctp.db` or `libsql://…` | Standard fee + analytics DB |
| `TURSO_AUTH_TOKEN` | `local` for file DB | Turso token for remote DB |

Optional app fees:

```bash
NEXT_PUBLIC_FAST_TX_FEE_BPS=4
NEXT_PUBLIC_FEE_ADDRESS_EVM=0x...
NEXT_PUBLIC_FEE_ADDRESS_SOL=...
```

(The fee recipients are only required once a wallet crosses the cumulative
Standard-fee threshold; zero-fee transfers work without them.)

## 4. Database

### Option A — mounted SQLite file (simplest, single replica)

- Coolify → Application → **Persistent Storage** → add volume, mount path `/data`
- Set `TURSO_DATABASE_URL=file:/data/cctp.db`
- Set `TURSO_AUTH_TOKEN=local`
- The container entrypoint runs `scripts/migrate.mjs` (drizzle-orm migrator) on every start.

### Option B — Turso / remote libSQL (recommended for backups)

1. Create a Turso database and token.
2. Run migrations once from your machine:

```bash
TURSO_DATABASE_URL="libsql://…" TURSO_AUTH_TOKEN="…" bunx drizzle-kit migrate
```

3. Set both variables in Coolify (runtime).

## 5. Deploy

Hit **Deploy** in Coolify. The Docker build does:

1. `bun install --frozen-lockfile` (Bun 1.3.14, matching `bun.lock`)
2. `bun run build` → refreshes CCTP metadata, validates RPCs, runs `next build`
3. runtime image contains only the traced standalone server (`node server.js`) on port 3000

Build time is roughly 3–6 minutes; memory peak ~2 GB (server has ~4.7 GB free).

## 6. Verify

```bash
curl -I https://cctp.example.com/
curl -s -X POST https://cctp.example.com/api/fees/standard \
  -H 'content-type: application/json' \
  -d '{"action":"preview","address":"0x5555555555555555555555555555555555555555","sourceChainId":84532,"amountAtomic":"1000000"}'
# → {"feeAtomic":"0","chargeFee":false}
```

If EVM wallets fail to open, the WalletConnect project ID was empty at build time.

## Notes

- Sui needs the `/api/sui-grpc/*` proxy; do not put the app behind a host that
  strips POST bodies or buffers binary responses.
- One replica only with the file database; use Turso for multiple replicas.
- The build runs `rpc:generate`, which probes public RPC endpoints. If the build
  host has no outbound network, use the Turso path and pre-generate metadata, or
  relax that script.
- Next.js 16.4.1 currently emits a security advisory nudge during local builds.
  In CI/Coolify no TTY is present, so the nudge does not block; still, plan to
  upgrade Next.js after the deployment is verified.

## Build performance

- **Bun 1.4.5** is pinned in `package.json` (`packageManager`) and the Dockerfile
  (security release).
- BuildKit cache mounts keep repeat builds fast:
  - `/root/.bun/install/cache` — package downloads
  - `/app/.next/cache` — Turbopack compile cache
  - `/app/.generated` — validated RPC metadata
- Docker sets `SKIP_RPC_VALIDATION=1` and `NEXT_BUILD_CPUS=6`:
  - RPC metadata is reused while it is younger than
    `RPC_METADATA_MAX_AGE_MS` (default 7 days); otherwise `rpc:generate`
    revalidates and refreshes the cache.
  - Static generation runs with 6 workers (8-core host).
- Keep `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` **runtime-only** in Coolify
  (`buildtime=false`) so they are not passed as Docker build args.
- Do not run a global `docker builder prune` on this host: it deletes the warm
  build caches.
- Typical timings: first build ~2–3 minutes; warm code-only build ~40–60s;
  runtime image ~457 MB.
