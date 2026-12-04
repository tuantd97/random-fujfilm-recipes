import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "vi"],
  // Used when the browser asks for neither language.
  defaultLocale: "en",
  localePrefix: "always",
  // Keeps the language picked in the header for a year.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];
