import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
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
