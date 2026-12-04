import { Suspense } from "react";
import { Aperture } from "lucide-react";
import { useTranslations } from "next-intl";

import { LanguageSwitcher } from "@/components/language-switcher";
import { NavLinks, NavLinksFallback } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link } from "@/i18n/navigation";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-4">
        <Link href="/" className="mr-1 flex items-center gap-2 font-semibold sm:mr-2">
          <Aperture className="size-5" />
          <span className="hidden sm:inline">Random Fuji Recipe</span>
        </Link>
        {/* usePathname can suspend on pages whose params aren't known at build time. */}
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
        <div className="ml-auto flex items-center gap-1.5">
          <Suspense fallback={<div className="h-7 w-14" />}>
            <LanguageSwitcher />
          </Suspense>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const t = useTranslations("Footer");
  const link = (href: string) =>
    function FooterLink(chunks: React.ReactNode) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {chunks}
        </a>
      );
    };

  return (
    <footer className="mx-auto w-full max-w-3xl px-4 py-6 text-center text-xs text-muted-foreground">
      {t.rich("text", {
        source: link("https://fujirecipes.io/recipes"),
        weather: link("https://open-meteo.com"),
        places: link("https://www.bigdatacloud.com"),
      })}
    </footer>
  );
}
