import type { NextConfig } from "next";

// The site is static: no API routes, no middleware, no server runtime needs.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
