import type { NextConfig } from "next";
import { legacyRedirects } from "./src/lib/legacy-redirects";

/**
 * Allow next/image to optimise assets served from the public R2 bucket.
 * Derived from R2_PUBLIC_BASE_URL so there's one source of truth; if it's
 * unset (e.g. a contributor working without storage credentials) we simply
 * register no remote host and local /images/* keeps working.
 */
function r2RemotePatterns(): NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
> {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) return [];
  try {
    const url = new URL(base);
    return [
      {
        protocol: url.protocol === "http:" ? "http" : "https",
        hostname: url.hostname,
        pathname: "/**",
      },
    ];
  } catch {
    console.warn(`[next.config] R2_PUBLIC_BASE_URL is not a valid URL: ${base}`);
    return [];
  }
}

const nextConfig: NextConfig = {
  redirects: async () => legacyRedirects,
  // Native binary, used to draw issue covers. Can't be bundled.
  serverExternalPackages: ["@napi-rs/canvas"],
  images: {
    remotePatterns: r2RemotePatterns(),
    // 31 days rather than 4 hours, so visitors rarely wait for a resize.
    // Uploads get a new address when they change; give a replaced file in
    // public/images a new name.
    minimumCacheTTL: 2678400,
  },
};

export default nextConfig;
