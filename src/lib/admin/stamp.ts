import type { SessionInfo } from "@/lib/dal";

/**
 * The `updatedAt` / `updatedBy` pair every admin write sets, so each screen
 * can say who last saved a record and when. Spread it into `.set()` or
 * `.values()`; pass the session `requireAdmin()` returned.
 */
export function stamp(me: SessionInfo) {
  return { updatedAt: new Date(), updatedBy: me.email ?? me.userId };
}
