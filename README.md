# Fuji X Today

A web app that suggests which Fujifilm film simulation recipe to shoot today, based on the light and weather where you are, or picks one at random. The recipes come from [fujirecipes.io](https://fujirecipes.io/recipes), [arpitphillips.com](https://arpitphillips.com/recipes/) and [thebostonfilm.com](https://thebostonfilm.com/recipes/). Not affiliated with Fujifilm.

- Next.js 16 (App Router, TypeScript)
- Tailwind CSS v4 + shadcn/ui
- Light / Dark / System theme (next-themes)
- **Weather where you are**: temperature, feels-like, today's high/low, rainfall, chance of rain, humidity, wind, cloud cover, UV, sunrise/sunset and golden hour
- **Top 3 recipes for the weather**, each with the reason it was suggested
- **Next 12 h** tab: the hourly forecast is split into light slots (night / golden hour / day × sky), each with its own top 3; heads-ups under the weather card for sunny golden hours, incoming rain and clearing rain (`src/lib/forecast-slots.ts`)
- Filter by shooting condition (the 8 scene categories from fujirecipes.io) plus a **tag** row for the 14 recipe tags no category covers (Daylight, Skin tones, Warm tones, Moody…), one tag at a time, combined with the category; the suggestions, the 12-hour view and the random picks only use the filtered list. URL param: `?tag=<slug>`. Tag badges on recipes are clickable filters.
- **Random** tab: draws 3 random recipes; press `Space` or `R` to draw again
- **`/recipes`**: the full list of recipes with filters (search by name/film/description, scene category, film simulation); filters live in the URL
- **`/recipes/[slug]`**: a detail page per recipe (settings, shooting tips, compatible cameras, categories, similar recipes), prerendered at build time
- Top header with a menu to switch between Home and Recipes, and an **EN | VI** language switcher
- **Three recipe sources**: the Recipes menu lists *All recipes*, *FujiRecipes* (39, from fujirecipes.io), *Arpit Phillips* (66, from arpitphillips.com Originals and Artist series) and *The Boston Film* (24, from thebostonfilm.com). Each has a page at `/recipes/source/<slug>` (`fujirecipes`, `arpit-phillips`, `boston-film`), with the same filters as `/recipes` and a tab row that carries them across. Some films exist in several sources with different settings; all are kept and every recipe shows its source.
- **Film brand filter** (Kodak, Fujifilm, Cine, Ilford & Harman, other brands, looks) on every list (`?brand=<slug>`). It is derived in `src/lib/brands.ts`: from `emulates` for FujiRecipes and The Boston Film, from the source's own card labels for Arpit Phillips. Old `/recipes/brand/<slug>` links redirect to the filter.
- The home page has the same source tabs as a filter (default: all). The "Now", "Next 12 h" and "Random" picks and the heads-ups all draw from the chosen source; it lives in the URL (`/<locale>?source=<slug>`).
- Each recipe has its own shareable link: `/<locale>?r=<slug>` (with a filter: `/<locale>?scene=<scene>&r=<slug>`)
- English and Vietnamese throughout, including shooting tips, recipe descriptions and setting names

## Languages (next-intl)

- Every URL has a locale prefix: `/en/...` or `/vi/...`. `src/proxy.ts` redirects other URLs using the saved choice (`NEXT_LOCALE` cookie), then the browser language, falling back to English. It also sends `hreflang` links.
- Config is in `src/i18n/`. The locale comes from the `[locale]` segment through `next/root-params`, which works with Cache Components.
- UI strings are in `messages/en.json` and `messages/vi.json`; keep both files with the same keys. Use `Link`, `useRouter` and `usePathname` from `@/i18n/navigation`, not from `next/*`.
- Library code returns message keys (reasons, sky and light labels, weather codes, setting groups), never display text.
- Data translations: `src/data/tips.json` (`{ slug: { en, vi } }`), `src/data/recipes.vi.json` (Vietnamese description, and `emulates` when it is a phrase), and `src/lib/setting-values.ts` (Vietnamese words inside setting values). Film simulation names, recipe names and camera models stay as they are.
- To add a recipe: add its `tips.json` entry in both languages and its `recipes.vi.json` description. A new tag, scene or setting name needs a message under `Tags`, `Scenes` or `SettingNames`; without one the English name is shown. Without a Vietnamese description the English one is shown.

## Weather and location

Everything runs in the browser and needs no API key:

| Data | Source |
| --- | --- |
| Weather forecast | [Open-Meteo Forecast API](https://open-meteo.com/en/docs) |
| Coordinates → city name | [BigDataCloud Reverse Geocoding (client-side, free)](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api) |
| City name → coordinates (manual search) | [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) |

- Open-Meteo only works with coordinates, so the city name comes from BigDataCloud's reverse geocoding. If that service fails, the app shows the coordinates and the weather still loads.
- Weather is fetched when the page loads and when you press **Refresh**.
- If location access is denied, a city search box appears. The city you pick is remembered in `localStorage` and used next time; press **My location** to switch back to GPS.
- The browser only allows location access on HTTPS or `localhost`. That's fine on Vercel.
- Recommendation logic: `src/lib/recommend.ts` (weather → weighted signals that match recipe categories and tags).

## How recipes are matched to the light

1. **Your correction wins.** The chips under the weather card say what the sky really looks like. It lasts 90 minutes and only near where you set it (`src/hooks/use-sky-override.ts`).
2. **Otherwise, measured sunlight.** `src/lib/light.ts` compares the radiation with what a cloudless sky would give at that sun angle: 70% or more is sunny, 40–70% soft sun, less is overcast. A satellite value from the last 90 minutes is used when there is one (Open-Meteo currently has none for most of Asia), else the forecast. Rain, storm, snow and fog still come from the weather code.
3. **Four models are compared.** When at most half agree with the reading, two picks follow it and the third is for the other likely sky.
4. **Phases follow the sun's angle** (`src/lib/sun.ts`): night below −6°, blue hour −6° to −4°, golden hour −4° to 6°, day above.
5. **Scoring** uses each recipe's tags plus a capped nudge from its settings (DR, tone curve, colour, clarity, WB shift; `src/lib/recipe-traits.ts`).

Corrections are logged on the device (`src/lib/light-feedback.ts`) so the app can later learn from them; nothing reads the log yet.

## Installing and offline use (PWA)

The site is an installable web app, aimed at iPhone and iPad.

- **Install:** open the site in Safari, tap Share, then **Add to Home Screen**. It opens full screen with its own icon.
- **Offline:** the first time it runs, a service worker (`public/sw-core.js`, started by `src/app/sw.js/route.ts`) saves the app files, the home page, the recipe list, and (in the background) every recipe page in the language you use. Switching language saves that language too. Without a connection you can still draw random recipes, browse and filter, and open any recipe. The weather shows the last saved reading, labelled "Offline".
- **Updates:** every deploy changes the worker (its version is the git commit, see `appVersion()` in `next.config.ts`). Installed apps check when opened and when you come back to them, then show **"A new version is available · Update"**. Tapping it switches to the new version and reloads.
- **iOS limits:** no background sync (the app only checks for updates while open), iOS may clear saved files if the device is short on space (they are saved again on the next visit), and there are no push notifications.
- The worker only runs in production builds. To try it: `yarn build && yarn start`, then open the site and go offline (stop the server). Set `APP_VERSION=anything` at build time to simulate a new deploy.
- The icons are drawn in `src/app/icons/[name]/route.tsx`; replace them if you want a different look.

## Requirements

- Node.js **>= 22.12** (Tailwind's Turbopack loader needs `require()` of ES modules). Node 24 LTS is recommended (see `.nvmrc`).
- **Yarn 1 (classic)**: the project uses Yarn only, not npm. The version is pinned in the `packageManager` field of `package.json` (`yarn@1.22.22`).

If Yarn isn't installed yet:

```bash
npm install -g yarn
```

or use Corepack, which ships with Node:

```bash
corepack enable
```

## Development

```bash
yarn install
yarn dev
```

Other commands:

| Command | Purpose |
| --- | --- |
| `yarn add <pkg>` | Add a dependency |
| `yarn add -D <pkg>` | Add a dev dependency |
| `yarn remove <pkg>` | Remove a package |
| `yarn build` | Production build |
| `yarn start` | Run the build |
| `yarn lint` | Run ESLint |

To add a shadcn/ui component:

```bash
npx shadcn@latest add <component>
```

(`npx` only runs the CLI. Yarn 1 doesn't have `dlx`. The shadcn CLI detects `yarn.lock` and installs dependencies with Yarn.)

> Don't run `npm install`: it creates a `package-lock.json` (that file is already in `.gitignore`), and two lockfiles in the repo will confuse Vercel.

## Refreshing the recipe data

The data is stored statically in `src/data/recipes.json` and `src/data/scenes.json`. To fetch it again from fujirecipes.io:

```bash
yarn scrape
```

Then commit the updated `recipes.json`.

### Arpit Phillips recipes

```bash
yarn scrape:arpit
```

`scripts/scrape-arpit.mjs` reads every recipe on the arpitphillips.com Originals page (the Artist series ones are already in it) and writes `src/data/arpit-recipes.json`. It takes only the settings table, a short intro and the card labels (whose film it is, what type), and converts setting and film simulation names to the ones used here so the filters work across sources. The long "why these values" notes are the author's writing and are not copied. The slugs get an `arpit-` prefix.

What the scraper does not produce, and must be added by hand for a new recipe:

- `src/data/arpit-tags.json`: scene categories and three tags per recipe. This assignment is ours, not the author's.
- `src/data/tips.json` and `src/data/recipes.vi.json`: tips in both languages and the Vietnamese description.
- Any new setting value wording in `src/lib/setting-values.ts`, and new setting names under `SettingNames` in both message files.

The shooting tips in `src/data/tips.json` and the Vietnamese descriptions in `src/data/recipes.vi.json` are hand-written in our own words and aren't produced by the scraper. The Notes/FAQ articles on fujirecipes.io are the author's copyrighted content and aren't copied; the app only links to the original page. For a new recipe, see **Languages** above (the tips section is hidden if there is no entry).

### The Boston Film recipes

```bash
yarn scrape:boston
```

`scripts/scrape-boston.mjs` writes `src/data/boston-recipes.json` with the name, emulated film and settings table of every recipe on thebostonfilm.com/recipes (slugs get a `boston-` prefix). The source has no Clarity value and names no cameras, so both are left out. Descriptions, scene categories and tags are ours, in `src/data/boston-notes.json`; tips and Vietnamese text go in the same files as for the other sources.

### Custom recipes

Recipes that aren't on fujirecipes.io (for example **Lucky Color 200**) live in `src/data/custom-recipes.json`, which `yarn scrape` never touches; `src/lib/recipes.ts` merges them into the same list. Each entry has the same shape as `recipes.json` plus `"custom": true`, and its `sourceUrl` points to the review the recipe was based on, so the detail page links to the film review instead of FujiRecipes. Add its translations too (see **Languages**), and check that `src/lib/brands.ts` puts its `emulates` in the right brand.

Custom recipes are currently **hidden** from the site: `SHOW_CUSTOM_RECIPES` in `src/lib/recipes.ts` is `false`, so they don't appear in any list, count or random pick, and their detail pages return 404. The data is untouched; set the flag to `true` to show them all again.

## Deploying to Vercel (Hobby/free)

1. Push the repo to GitHub.
2. In Vercel, go to **Add New → Project → Import** the repo.
3. Keep the defaults (Framework: Next.js). Vercel sees `yarn.lock` and runs `yarn install` and `yarn build` on its own, so you don't need to change the Install/Build Command or add any environment variables.
4. Node.js version: under **Settings → Build and Deployment → Node.js Version**, pick **24.x** (or 22.x). `engines.node` in `package.json` requires >= 22.12.

## Troubleshooting

**`Cannot find module '.../node_modules/@tailwindcss/turbopack/dist/index.js'`** when running `yarn dev`

This usually happens after reinstalling `node_modules` or switching Node versions while the old Turbopack cache in `.next` is still around. To fix it:

1. Stop every running `yarn dev` (Ctrl+C), then check that nothing is still listening on port 3000: `lsof -iTCP:3000 -sTCP:LISTEN`
2. Delete the cache and start again:

```bash
rm -rf .next && yarn dev
```

If that still doesn't work, reinstall the dependencies: `rm -rf node_modules .next && yarn install && yarn dev`
