import { readdirSync, statSync } from "node:fs";
import path from "node:path";

import { routing } from "@/i18n/routing";
import { recipes } from "@/lib/recipes";

// What the service worker should keep for offline use: every recipe detail page (per language)
// and the build's static files (JS, CSS, fonts). Generated at build time.
function staticFiles(dir: string, base = ""): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const full = path.join(dir, name);
    const rel = `${base}/${name}`;
    if (statSync(full).isDirectory()) return staticFiles(full, rel);
    return name.endsWith(".map") ? [] : [`/_next/static${rel}`];
  });
}

export function GET() {
  const assets = staticFiles(path.join(process.cwd(), ".next", "static"));
  const pages = Object.fromEntries(
    routing.locales.map((locale) => [locale, recipes.map((r) => `/${locale}/recipes/${r.slug}`)]),
  );
  return Response.json(
    { assets, pages },
    { headers: { "Cache-Control": "no-cache, no-store, must-revalidate" } },
  );
}
