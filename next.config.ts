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
      // The shipper portal sign in lives with the portal.
      { source: "/login", destination: "/portal/login", permanent: false },
    ];
  },
};

export default nextConfig;
