#!/bin/sh
set -e

# Apply Drizzle migrations before the app starts. This is idempotent and works
# for both a mounted SQLite file (`file:/data/cctp.db`) and a remote libSQL /
# Turso database. A failed migration is logged but does not prevent the app from
# starting, so the deploy can be inspected from the browser.
if [ -n "${TURSO_DATABASE_URL:-}" ] && [ -x "./node_modules/.bin/drizzle-kit" ]; then
  echo "[entrypoint] applying database migrations"
  ./node_modules/.bin/drizzle-kit migrate || echo "[entrypoint] migration failed; continuing"
fi

exec "$@"
