// The service worker entry. Its bytes change with every build (VERSION), which is what makes
// browsers install the new worker; the logic itself lives in public/sw-core.js.
export function GET() {
  const body = `const VERSION = ${JSON.stringify(process.env.APP_VERSION ?? "dev")};\nimportScripts("/sw-core.js");\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
