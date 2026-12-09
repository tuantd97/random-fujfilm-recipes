import { execSync } from "node:child_process";

import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Identifies this build for the service worker: a new deploy must change the worker's bytes
// so installed apps notice it and offer the update.
function appVersion() {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return String(Date.now());
  }
}

const nextConfig: NextConfig = {
  env: { APP_VERSION: appVersion() },
  // The worker files must never be served from the HTTP cache, or updates would be missed.
  async headers() {
    return ["/sw.js", "/sw-core.js"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
    }));
  },
  // The film-brand pages became a filter on the recipe list.
  async redirects() {
    return [
      {
        source: "/:locale(en|vi)/recipes/brand/:brand",
        destination: "/:locale/recipes?brand=:brand",
        permanent: true,
      },
      { source: "/recipes/brand/:brand", destination: "/recipes?brand=:brand", permanent: true },
    ];
  },
  /* config options here */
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

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
