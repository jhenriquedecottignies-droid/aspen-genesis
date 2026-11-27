import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      ...(process.env.ASPEN_ALLOW_FRAMING ? [] : [{ key: "X-Frame-Options", value: "DENY" }]), // framing is blocked in production; only the local UX-audit harness sets ASPEN_ALLOW_FRAMING
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },
  cacheComponents: true,
  serverExternalPackages: ["postgres"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
