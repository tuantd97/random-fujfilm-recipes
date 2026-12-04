"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// next-themes renders an inline <script> that sets the theme before first paint.
// It only needs to run from the server HTML. When React renders the layout in
// the browser (e.g. switching language), a JS <script> would never run and React
// warns about it, so mark the client copy as inert data instead.
const scriptProps = {
  type: typeof window === "undefined" ? "text/javascript" : "text/plain",
};

export function ThemeProvider(props: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider scriptProps={scriptProps} {...props} />;
}
