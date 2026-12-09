import { ImageResponse } from "next/og";

// App icons for the web manifest and the iOS home screen, drawn at build time.
// The file extension in the URL keeps them out of the locale proxy.
const ICONS = {
  "icon-192.png": { size: 192, maskable: false },
  "icon-512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
  // iOS rounds the corners itself, so this one must be a full, opaque square.
  "apple-180.png": { size: 180, maskable: true },
} as const;

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_request: Request, ctx: RouteContext<"/icons/[name]">) {
  const { name } = await ctx.params;
  const icon = ICONS[name as keyof typeof ICONS];
  if (!icon) return new Response("Not found", { status: 404 });

  const { size, maskable } = icon;
  // Maskable icons keep their artwork inside the central 80% safe zone.
  const art = size * (maskable ? 0.5 : 0.62);
  const ring = art * 0.12;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1c1917 0%, #0c0a09 100%)",
          borderRadius: maskable ? 0 : size * 0.22,
        }}
      >
        <div
          style={{
            width: art,
            height: art,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            border: `${ring}px solid #f5f5f4`,
          }}
        >
          <div
            style={{
              width: art * 0.36,
              height: art * 0.36,
              borderRadius: "50%",
              background: "#f59e0b",
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
