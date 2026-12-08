# Repository Guidelines

## Friction Logging
- Log papercuts and friction (tooling, docs, APIs, tests, conventions) as you hit them with `bunx frog log`.
- Do not add global, system, or internal friction.
- Run `bunx frog list` first to see what is already known.

## Project Structure & Module Organization
- Next.js App Router lives in `app/` (`layout.tsx`, `page.tsx`, `og/`), with global styles in `app/globals.css`.
- UI is split between `components/` (shadcn/Radix-based atoms, wallet/bridge widgets) and `public/` assets (chain icons).
- **`lib/cctp/`** — Custom CCTP v2 library supporting EVM and Solana bridging:
  - `types.ts`, `shared.ts`, `errors.ts`, `steps.ts`, `nonce.ts` — Core utilities
  - `evm/burn.ts` — EVM depositForBurn builder
  - `solana/burn.ts`, `solana/mint.ts` — Solana transaction builders with PDA derivation
  - `hooks/useBurn.ts`, `hooks/useMint.ts` — Unified React hooks (auto-route to EVM or Solana)
- **`lib/hooks/`** — UI-level hooks (`useBridgeSteps`, `useMintPolling`, `useClaimHandler`, `useCrossEcosystemBridge`)
- **`lib/store/`** — Zustand transaction store with localStorage persistence
- **`lib/bridgeConfig.ts`** — Circle Bridge config facade for EVM-only routes and chain metadata
- Architecture notes and tasks belong in `docs/tasks/`. Keep README aligned when behavior changes.

## Build, Test, and Development Commands
- Install: `bun install` (pref) or your package manager.
- Develop: `bun run dev` (Next.js + Turbopack).
- Lint: `bun run lint` (Next ESLint config).
- Build: `bun run build`; Production serve: `bun run start`.
- No test suite checked in yet; add `bunx vitest`/`bunx jest` when introducing tests and wire scripts accordingly.

## Coding Style & Naming Conventions
- TypeScript-first; prefer small, pure functions and composition. Client/server boundaries must stay explicit in App Router.
- Components and files: PascalCase for React components, camelCase for functions/variables, `useX` for hooks, `<verb><Noun>Guard` for guards.
- State: Zustand slices live under `lib/store/`; async data via TanStack Query with `staleTime: 300_000`, `gcTime: 600_000` unless a tighter window is justified.
- Styling: Tailwind (v4) utilities in components; avoid inline color literals—use semantic classes/tokens.

## Testing Guidelines
- Add tests beside implementation (`*.test.ts` / `*.test.tsx`) when expanding logic; mock BridgeKit/viem/wallet calls to avoid network usage.
- Validate linting before PRs; keep tests deterministic (no real RPCs or wallets).

## Commit & Pull Request Guidelines
- Conventional Commits with context: `git add -A && git commit -m "<type>(<scope>): <summary> — <detail>"`.
- PRs: clear description, linked issue (if any), before/after screenshots for UI changes, and notes on env vars or migrations. Keep `README.md` and any relevant `docs/` entries updated.
- Avoid introducing legacy compatibility without discussion; prefer minimal, forward-looking changes.

## Configuration & Security Tips
- Configure via `.env.local`; key vars: `NEXT_PUBLIC_BRIDGEKIT_ENV` (`testnet`/`mainnet`), optional fast transfer fee config (`NEXT_PUBLIC_FAST_TX_FEE_BPS`, `NEXT_PUBLIC_FEE_ADDRESS_EVM`, `NEXT_PUBLIC_FEE_ADDRESS_SOL`).
- Do not commit secrets or private RPC URLs; rely on Bridge Kit chain metadata instead of hardcoding addresses.

## Standard fee quotes
- Standard transfers do not request wallet message signatures. Fee quotes must never lock an unauthenticated wallet address.
- Verify receipt ownership and contents before claiming a transaction hash; retain unique chain/hash accounting and monotonic fee thresholds.

## SDK chain updates
- Refresh both CCTP and RPC metadata after SDK upgrades. Verify new chain RPC coverage and fee-contract metadata before release; SDK inclusion does not establish live transfer success.

## Runtime security
- Use Bun and `bun.lock` for dependency installs; `packageManager` pins Bun.
- Deploy on Node.js 22.23.4 or a newer 22.x patch, matching `engines` and `.nvmrc`. A manifest constraint does not patch the host runtime.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
