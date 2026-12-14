import { loadEnvConfig } from "@next/env";
import type { Config } from "drizzle-kit";

// drizzle-kit runs outside Next, so .env.local isn't loaded for us.
loadEnvConfig(process.cwd());

// Not throwing when DATABASE_URL is absent: `drizzle-kit generate` only reads
// the schema and works offline. Commands that do need a connection
// (`migrate`, `push`, `studio`) report the missing URL themselves.
export default {
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // Neon recommends the direct (unpooled) endpoint for DDL; fall back to the
  // pooled URL when only one is configured.
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
} satisfies Config;
