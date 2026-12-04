"use client";

import { useLocale, useTranslations } from "next-intl";

import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** EN | VI toggle: same page and filters in the other language; the choice is remembered. */
export function LanguageSwitcher() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-lg border p-0.5">
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === locale}
          onClick={() => {
            if (l === locale) return;
            router.replace(`${pathname}${window.location.search}`, { locale: l, scroll: false });
          }}
          className={cn(
            "rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground uppercase transition-colors hover:text-foreground",
            l === locale && "bg-muted text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
