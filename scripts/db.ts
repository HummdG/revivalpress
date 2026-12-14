import { loadEnvConfig } from "@next/env";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "../src/lib/db/schema";

/**
 * Database client for CLI scripts.
 *
 * Separate from src/lib/db/client.ts because that module is marked
 * `server-only` and cannot be imported outside the Next runtime. This one
 * prefers the unpooled Neon endpoint, which is what you want for DDL and
 * bulk writes.
 *
 * Imports use relative paths, not the `@/*` alias — tsx does not resolve
 * tsconfig path aliases.
 */

loadEnvConfig(process.cwd());

if (typeof globalThis.WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

const connectionString =
  process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "DATABASE_URL is not set. Copy .env.local.example to .env.local and " +
      "add your Neon connection string.",
  );
  process.exit(1);
}

export const pool = new Pool({ connectionString, max: 1 });
export const db = drizzle(pool, { schema });
export { schema };
