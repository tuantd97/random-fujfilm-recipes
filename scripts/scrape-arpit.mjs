// Scrapes the recipe bank at https://arpitphillips.com/recipes/ into
// src/data/arpit-recipes.json. Run manually with `yarn scrape:arpit`.
//
// Only the settings table, the short intro and the card labels are taken. The long
// "why these values" notes are the author's writing and are not copied: the app
// shows its own tips and links back to the page.
import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://arpitphillips.com";
const OUT = new URL("../src/data/arpit-recipes.json", import.meta.url);

// The recipes were built on the X-T5; the same sensor sits in these bodies (per the source).
const CAMERAS = ["X-T5", "X100VI", "X-H2", "X-T50"];

const decode = (s) =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

async function get(path) {
  const res = await fetch(BASE + path, { headers: { "user-agent": "random-fuji-recipe-scraper" } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- normalisation: make the values look like the ones from fujirecipes.io -------------

const FILM_SIMULATIONS = [
  [/^acros.*green/i, "Acros + G (green filter)"],
  [/^acros.*red/i, "Acros + R (red filter)"],
  [/^acros.*yellow/i, "Acros + Ye (yellow filter)"],
  [/^acros/i, "Acros"],
  [/^astia/i, "Astia / Soft"],
  [/^classic chrome/i, "Classic Chrome"],
  [/^classic neg/i, "Classic Negative"],
  [/^eterna bleach/i, "Eterna Bleach Bypass"],
  [/^eterna/i, "Eterna / Cinema"],
  [/^nostalgic neg/i, "Nostalgic Negative"],
  [/^pro neg\. hi/i, "Pro Neg. Hi"],
  [/^pro neg\. std/i, "Pro Neg. Std"],
  [/^provia/i, "Provia / Standard"],
  [/^reala ace/i, "Reala Ace"],
  [/^velvia/i, "Velvia / Vivid"],
];

const SETTING_NAMES = {
  "Film Simulation": "Film Simulation",
  "Dynamic Range": "Dynamic Range",
  "Highlight (Tone Curve)": "Highlight",
  "Tone Curve. Highlight": "Highlight",
  "Shadow (Tone Curve)": "Shadow",
  "Tone Curve. Shadow": "Shadow",
  Color: "Color",
  "Monochromatic Color": "Monochromatic Color",
  "White Balance": "White Balance",
  "Color Chrome Effect": "Color Chrome FX",
  "Color Chrome FX Blue": "Color Chrome FX Blue",
  Sharpness: "Sharpness",
  "High ISO NR": "Noise Reduction",
  Clarity: "Clarity",
  "Grain Effect": "Grain Effect",
  ISO: "ISO",
  "Exposure Compensation": "Exposure Comp.",
};

const ORDER = [
  "Film Simulation",
  "Dynamic Range",
  "Highlight",
  "Shadow",
  "Color",
  "Monochromatic Color",
  "White Balance",
  "WB Shift",
  "Color Chrome FX",
  "Color Chrome FX Blue",
  "Sharpness",
  "Noise Reduction",
  "Clarity",
  "Grain Effect",
  "ISO",
  "Exposure Comp.",
];

const minus = (s) => s.replace(/-/g, "−");
const signed = (n) => (/^[+−-]/.test(n) || n === "0" ? minus(n) : `+${n}`);

/** "Daylight, +2 Red & −4 Blue" -> White Balance "Daylight" + WB Shift "Red +2 · Blue −4". */
function splitWhiteBalance(value) {
  const m = value.match(/^(.*?),\s*([+−-]?\d+) Red\s*[&/]\s*([+−-]?\d+) Blue$/);
  if (!m) return [{ name: "White Balance", value: value.replace(/(\d) K\)/g, "$1K)") }];
  let balance = m[1].trim().replace(/(\d) K\)/g, "$1K)");
  if (/^Kelvin/i.test(balance)) balance = "Kelvin (about 400 K above the room)";
  if (/^Daylight, or measured/i.test(balance)) balance = "Daylight (or measured to the strobe)";
  return [
    { name: "White Balance", value: balance },
    { name: "WB Shift", value: `Red ${signed(m[2])} · Blue ${signed(m[3])}` },
  ];
}

/** Keep only the numeric range of the exposure compensation; the hints live in our tips. */
function exposureComp(value) {
  const m = value.match(/^([+−-]?\s?\d[\d⅓⅔½¼¾\s/]*?)(?:\s+to\s+([+−-]?\s?\d[\d⅓⅔½¼¾\s/]*?))?(?=\s*[(.,]|$)/);
  if (!m) return value;
  const first = minus(m[1].replace(/\s+/g, " ").trim());
  const second = m[2] ? minus(m[2].replace(/\s+/g, " ").trim()) : "";
  const range = second ? `${first} to ${second}` : first;
  return range === "0" ? "0" : `${range} EV`;
}

function normaliseSettings(rows) {
  const out = [];
  for (const [rawName, rawValue] of rows) {
    const name = SETTING_NAMES[rawName];
    if (!name) throw new Error(`Unknown setting name: ${rawName}`);
    let value = rawValue.replace(/-/g, (c, i, s) => (/\d/.test(s[i + 1] ?? "") && /[\s,(]/.test(s[i - 1] ?? " ") ? "−" : c));
    if (name === "Film Simulation") {
      const hit = FILM_SIMULATIONS.find(([pattern]) => pattern.test(value));
      if (!hit) throw new Error(`Unknown film simulation: ${value}`);
      value = hit[1];
    }
    if (name === "White Balance") {
      out.push(...splitWhiteBalance(rawValue));
      continue;
    }
    if (name === "ISO") value = value.replace(/^Auto,\s*(\d+)-(\d+)$/, "Auto, ISO $1–$2");
    if (name === "Exposure Comp.") value = exposureComp(rawValue);
    if (name === "Monochromatic Color") {
      // "0 (neutral)", "0 WC & 0 MG" and "WC 0 & MG 0" all become "0" or "WC 0 · MG 0".
      value = value.replace(/\s*\(.*\)$/, "");
      const wcMg = value.match(/^(?:WC\s*)?([+−-]?\d+)\s*(?:WC)?\s*&\s*(?:MG\s*)?([+−-]?\d+)\s*(?:MG)?$/);
      if (wcMg) value = `WC ${signed(wcMg[1])} · MG ${signed(wcMg[2])}`;
    }
    out.push({ name, value });
  }
  return out.sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name));
}

// --- scraping ---------------------------------------------------------------------------

function parseIndex(html) {
  const cards = [];
  for (const m of html.matchAll(/<a class="card"[^>]*href="\/recipes\/originals\/([^"/]+)\/"[\s\S]*?<\/a>/g)) {
    const chips = [...m[0].matchAll(/<span class="chip">([\s\S]*?)<\/span>/g)].map((c) => decode(c[1]));
    cards.push({ slug: m[1], chips });
  }
  return cards;
}

function parseDetail(html) {
  const title = decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  const intro = html.match(/id="the-recipe">[^<]*<\/p>\s*<div class="md"><p>([\s\S]*?)<\/p>/)?.[1] ?? "";
  const table = html.match(/<table>\s*<thead>\s*<tr>\s*<th>Setting<\/th>\s*<th>Value<\/th>[\s\S]*?<\/table>/)?.[0];
  if (!table) throw new Error(`no settings table on ${title}`);
  const rows = [...table.matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)].map((r) => [
    decode(r[1]),
    decode(r[2]),
  ]);
  return { title, description: shortIntro(intro), settings: normaliseSettings(rows) };
}

/**
 * The intro paragraph minus how the recipe was derived ("Research-backed original,
 * derived from the ... datasheet (archived)."), cut to at most two sentences.
 */
function shortIntro(html) {
  let text = decode(html).replace(/\s*Derivation in the notes\.?/i, "");
  if (/^Research-backed/i.test(text)) {
    const lead = text.search(/\sReproduces\s/);
    text =
      lead !== -1
        ? text.slice(lead).trim()
        : text.replace(/^Research-backed[\s\S]*?\(archived[^)]*\)[^.]*\.\s+/i, "");
  }
  // Split after . ! ? (optionally followed by a closing quote or bracket) before a capital.
  const sentences = text.split(/(?<=[.!?]["”)]?)\s+(?=["“A-Z])/);
  // Sentences that only point at the notes further down the source page are dropped.
  const keep = sentences.filter((t) => !/\b(?:in|see) the (?:validation )?notes\b/i.test(t));
  if (keep.length > 0) sentences.splice(0, sentences.length, ...keep);
  let out = sentences[0];
  if (sentences[1] && sentences[1].length >= 25 && (out + " " + sentences[1]).length <= 300) out += " " + sentences[1];
  return out;
}

async function main() {
  const originals = parseIndex(await get("/recipes/originals/"));
  // The artist series page lists recipes that already exist in the originals bank.
  const painting = parseIndex(await get("/recipes/painting/").then((h) => h.replace(/\/recipes\/originals\//g, "/recipes/originals/")));
  console.log(`originals: ${originals.length}, painting page links: ${painting.length}`);
  const bySlug = new Map(originals.map((c) => [c.slug, c]));
  for (const c of painting) if (!bySlug.has(c.slug)) bySlug.set(c.slug, c);

  const recipes = [];
  for (const { slug, chips } of bySlug.values()) {
    const detail = parseDetail(await get(`/recipes/originals/${slug}/`));
    const [origin, kind] = chips;
    recipes.push({
      slug: `arpit-${slug}`,
      name: detail.title,
      emulates: ["Kodak", "Fujifilm", "Ilford"].includes(origin) && !/^AP's /.test(detail.title) ? detail.title : "",
      description: detail.description,
      origin,
      kind,
      settings: detail.settings,
      cameras: CAMERAS,
      sourceUrl: `${BASE}/recipes/originals/${slug}/`,
      source: "arpit-phillips",
    });
    console.log(`  ✓ ${detail.title}`);
    await sleep(200);
  }

  await mkdir(new URL(".", OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(recipes, null, 2) + "\n");
  console.log(`Wrote ${recipes.length} recipes to src/data/arpit-recipes.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
