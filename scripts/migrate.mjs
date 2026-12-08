/**
 * Runtime migration runner for the standalone production image.
 *
 * Uses drizzle-orm's migrator (a runtime dependency) instead of drizzle-kit
 * (a dev dependency), so the production image does not need the full toolchain.
 */
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  console.log("[migrate] TURSO_DATABASE_URL not set; skipping migrations");
  process.exit(0);
}

const client = createClient({
  url,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

try {
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  console.log("[migrate] migrations applied");
} catch (error) {
  console.error("[migrate] migration failed:", error);
  process.exitCode = 1;
} finally {
  client.close();
}
