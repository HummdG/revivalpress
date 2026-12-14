import type { NextConfig } from "next";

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
  images: {
    remotePatterns: r2RemotePatterns(),
  },
};

export default nextConfig;
