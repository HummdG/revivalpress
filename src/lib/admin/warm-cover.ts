import "server-only";
import { after } from "next/server";
import { COVER_VARIANTS } from "@/lib/cover-size";
import { publicUrl } from "@/lib/storage/r2";

/**
 * Has the resized copies of a new cover made now, once the response is sent,
 * so the first reader doesn't wait for them.
 */
export function warmCover(key: string) {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return;
  after(() =>
    Promise.allSettled(
      COVER_VARIANTS.map(async (w) => {
        const url = new URL("/_next/image", site);
        url.search = new URLSearchParams({
          url: publicUrl(key),
          w: String(w),
          q: "75",
        }).toString();
        const res = await fetch(url, {
          headers: { Accept: "image/webp,*/*" },
          cache: "no-store",
        });
        await res.arrayBuffer();
      }),
    ),
  );
}
