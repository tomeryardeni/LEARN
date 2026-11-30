import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mail libraries that rely on Node's own module loading.
  serverExternalPackages: ["imapflow", "mailparser"],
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
