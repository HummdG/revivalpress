import "server-only";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

// The Neon serverless driver talks WebSocket. Node 22+ ships a global
// WebSocket; older runtimes need the `ws` polyfill.
if (typeof globalThis.WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. This app needs a Postgres connection string " +
      "(Neon). Copy .env.local.example to .env.local and fill it in. On " +
      "Vercel, set it for Production, Preview and Development — the build " +
      "itself queries the database via generateStaticParams.",
  );
}

declare global {
  var __rp_pool: Pool | undefined;
}

// Reuse the pool across hot reloads in dev so we don't leak connections.
const pool = global.__rp_pool ?? new Pool({ connectionString });
if (process.env.NODE_ENV !== "production") global.__rp_pool = pool;

export const db = drizzle(pool, { schema });
export { schema };
