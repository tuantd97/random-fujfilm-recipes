import { Suspense } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { NavLinks, NavLinksFallback } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link } from "@/i18n/navigation";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] max-[359px]:gap-1 max-[359px]:px-2">
        <Link href="/" className="mr-1 font-semibold whitespace-nowrap max-[359px]:mr-0 max-[359px]:text-sm sm:mr-2">
          Fuji X Today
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
