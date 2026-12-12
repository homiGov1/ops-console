import type { NextConfig } from "next";

// Every console page is per-admin and dynamic (session cookie), so no prerendering/cache components.
const nextConfig: NextConfig = {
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
