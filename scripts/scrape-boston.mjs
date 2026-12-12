// Scrapes the recipes at https://thebostonfilm.com/recipes/ into
// src/data/boston-recipes.json. Run manually with `yarn scrape:boston`.
//
// Only the name, the film it emulates and the settings table are taken. Descriptions,
// scenes and tips are our own (`boston-notes.json`, `tips.json`, `recipes.vi.json`).
// The site's robots.txt and llms.txt welcome crawling and citing; every recipe links back.
import { readFile, writeFile } from "node:fs/promises";

const BASE = "https://thebostonfilm.com";
const OUT = new URL("../src/data/boston-recipes.json", import.meta.url);
const NOTES = new URL("../src/data/boston-notes.json", import.meta.url);

const FILM_SIMULATIONS = {
  Acros: "Acros",
  Astia: "Astia / Soft",
  "Classic Chrome": "Classic Chrome",
  "Classic Neg": "Classic Negative",
  Eterna: "Eterna / Cinema",
  "Nostalgic Neg": "Nostalgic Negative",
  Provia: "Provia / Standard",
  Velvia: "Velvia / Vivid",
};

const SETTING_NAMES = {
  "Film simulation": "Film Simulation",
  "Dynamic range": "Dynamic Range",
  Highlight: "Highlight",
  Shadow: "Shadow",
  Color: "Color",
  "White balance": "White Balance",
  "WB shift": "WB Shift",
  "Color Chrome": "Color Chrome FX",
  "Color Chrome FX Blue": "Color Chrome FX Blue",
  Sharpness: "Sharpness",
  "Noise reduction": "Noise Reduction",
  "Grain effect": "Grain Effect",
  ISO: "ISO",
  "Exposure comp.": "Exposure Comp.",
};
const ORDER = Object.values(SETTING_NAMES);

// Only names of real film; "warm autumn color negative" and the like describe a look.
const FILM_STOCK = /kodak|fuji|ilford|cinestill|agfa|polaroid|lomography/i;

const decode = (s) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const minus = (s) => s.replace(/-(?=\d)/g, "−");

async function get(path) {
  const res = await fetch(BASE + path, { headers: { "user-agent": "random-fuji-recipe-scraper" } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

function normaliseValue(name, raw) {
  switch (name) {
    case "Film Simulation":
      if (!FILM_SIMULATIONS[raw]) throw new Error(`Unknown film simulation: ${raw}`);
      return FILM_SIMULATIONS[raw];
    case "WB Shift": {
      if (raw === "0") return "Red 0 · Blue 0";
      const m = raw.match(/^R([+-]?\d+) B([+-]?\d+)$/);
      if (!m) throw new Error(`Unknown WB shift: ${raw}`);
      return minus(`Red ${m[1]} · Blue ${m[2]}`);
    }
    case "Grain Effect":
      return raw.replace(" / ", ", ");
    case "ISO":
      return raw.replace(/^up to (\d+)$/, "Auto, up to ISO $1");
    case "Exposure Comp.":
      return raw === "0" ? "0" : `${minus(raw)} EV`;
    default:
      return minus(raw);
  }
}

function parseRecipe(slug, html) {
  const name = decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  const film = decode(html.match(/emulates ([\s\S]*?)<\/p>/)?.[1] ?? "");
  const table = html.match(/<table class="spec-table">[\s\S]*?<\/table>/)?.[0];
  if (!name || !film || !table) throw new Error(`${slug}: page layout changed`);
  const settings = [...table.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map((m) => {
    const setting = SETTING_NAMES[decode(m[1])];
    if (!setting) throw new Error(`Unknown setting name: ${decode(m[1])}`);
    return { name: setting, value: normaliseValue(setting, decode(m[2])) };
  });
  const mono = settings[0].value === "Acros";
  return {
    slug: `boston-${slug}`,
    name,
    emulates: FILM_STOCK.test(film)
      ? film.replace(/ \(B&W\)$/, "").replace(/ slide$/, "").replace(/-negative style$/, " negative")
      : "",
    settings: settings
      // The camera has no Color setting in black and white.
      .filter((s) => !(mono && s.name === "Color"))
      .sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name)),
    // The source names no cameras, only "bodies that support these options".
    cameras: [],
    sourceUrl: `${BASE}/recipes/${slug}/`,
    source: "boston-film",
  };
}

const index = await get("/recipes/");
const slugs = [...new Set([...index.matchAll(/href="(?:https:\/\/thebostonfilm\.com)?\/recipes\/([a-z0-9-]+)\/"/g)].map((m) => m[1]))];
if (slugs.length === 0) throw new Error("No recipe links found: page layout changed");
const recipes = [];
for (const slug of slugs) {
  recipes.push(parseRecipe(slug, await get(`/recipes/${slug}/`)));
  await new Promise((r) => setTimeout(r, 300));
}
await writeFile(OUT, JSON.stringify(recipes, null, 2) + "\n");
console.log(`Wrote ${recipes.length} recipes to src/data/boston-recipes.json`);

const notes = JSON.parse(await readFile(NOTES, "utf8"));
const missing = recipes.filter((r) => !notes[r.slug]).map((r) => r.slug);
if (missing.length > 0) console.warn(`Add notes, tips and Vietnamese text for: ${missing.join(", ")}`);
