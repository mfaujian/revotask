import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Project instructions live in the root CLAUDE.md: stop `next dev` writing agent files.
  agentRules: false,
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
