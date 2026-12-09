/* Service worker logic. `VERSION` is defined by /sw.js, which imports this file. */
const CACHE = `fuji-${VERSION}`;
const META = "fuji-meta"; // survives updates: remembers the visitor's language
const LOCALES = ["en", "vi"];
const SHELL = LOCALES.flatMap((l) => [`/${l}`, `/${l}/recipes`, `/${l}/offline`]);
const NETWORK_WAIT_MS = 3000;

const localeOf = (pathname) => LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));

async function savedLocale() {
  const res = await (await caches.open(META)).match("/__locale");
  const locale = res ? await res.text() : "";
  return LOCALES.includes(locale) ? locale : self.navigator.language.startsWith("vi") ? "vi" : "en";
}

async function put(cache, url, res) {
  if (res.ok && !res.redirected) await cache.put(url, res);
}

// Install: keep the app shell and every static file, so the app opens with no network.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const shell = await Promise.allSettled(
        SHELL.map(async (url) => {
          const res = await fetch(url, { cache: "reload" });
          if (!res.ok || res.redirected) throw new Error(url);
          await cache.put(url, res);
        }),
      );
      // A broken shell would make an "installed" app useless offline: retry the install later.
      if (shell.some((r) => r.status === "rejected")) throw new Error("shell precache failed");

      try {
        const { assets } = await (await fetch("/sw-pages.json", { cache: "reload" })).json();
        await Promise.allSettled(
          assets.map(async (url) => {
            if (await cache.match(url)) return;
            await put(cache, url, await fetch(url));
          }),
        );
      } catch {
        // Static files are also cached as they're used, so this is only a head start.
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("fuji-") && n !== CACHE && n !== META).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // weather and place lookups stay with the app

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(navigate(event, url));
  }
  // Everything else (Next's data requests, prefetches) goes straight to the network.
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

async function navigate(event, url) {
  const cache = await caches.open(CACHE);
  const key = url.pathname; // query strings (?r=, ?scene=) don't change the page's HTML
  const cached = await cache.match(key);

  const network = fetch(event.request).then(async (res) => {
    // Only refresh pages we already keep; new pages are added by WARM, not by browsing.
    if (cached) event.waitUntil(put(cache, key, res.clone()));
    return res;
  });

  if (!cached) {
    try {
      return await network;
    } catch {
      return offlineFallback(cache, url);
    }
  }
  // Weak signal: show the saved page instead of waiting on a slow network.
  const wait = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_WAIT_MS));
  event.waitUntil(network.catch(() => undefined));
  return Promise.race([network, wait]).catch(() => cached);
}

async function offlineFallback(cache, url) {
  const locale = localeOf(url.pathname) ?? (await savedLocale());
  if (url.pathname === "/") {
    const home = await cache.match(`/${locale}`);
    if (home) return home;
  }
  return (await cache.match(`/${locale}/offline`)) ?? Response.error();
}

self.addEventListener("message", (event) => {
  const data = event.data ?? {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (data.type === "WARM" && LOCALES.includes(data.locale)) {
    event.waitUntil(warm(data.locale, event.source));
  }
});

// Fetch every recipe page of one language in the background (a few at a time).
async function warm(locale, client) {
  const meta = await caches.open(META);
  await meta.put("/__locale", new Response(locale));
  const cache = await caches.open(CACHE);
  let pages;
  try {
    pages = (await (await fetch("/sw-pages.json", { cache: "reload" })).json()).pages[locale] ?? [];
  } catch {
    return;
  }
  const todo = [];
  for (const url of pages) if (!(await cache.match(url))) todo.push(url);

  const queue = [...todo];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        try {
          await put(cache, url, await fetch(url));
        } catch {
          return; // offline again: the next launch continues
        }
      }
    }),
  );
  client?.postMessage({ type: "WARMED", locale });
}
