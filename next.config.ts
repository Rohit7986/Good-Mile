import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@electric-sql/pglite"],
  async redirects() {
    return [
      // Freight Security moved into the Shippers page.
      { source: "/freight-security", destination: "/shippers#freight-security", permanent: false },
    ];
  },
};

export default nextConfig;
