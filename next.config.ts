import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects: () => [
    { source: "/settings", destination: "/admin/settings", permanent: true },
  ],
  cacheComponents: true,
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
