"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { recipes, recipesInScope } from "@/lib/recipes";
import { sourceHref, sources } from "@/lib/sources";
import { cn } from "@/lib/utils";

/** Tabs between the recipe sources that carry the current filters along. */
export function SourceSwitcher({ active, search }: { active?: string; search: string }) {
  const t = useTranslations("Catalog");
  const tFilters = useTranslations("Filters");
  const tSources = useTranslations("Sources");
  const items = [
    { slug: undefined, name: tFilters("all"), count: recipes.length },
    ...sources.map((s) => ({
      slug: s.slug,
      name: tSources(`${s.slug}.name`),
      count: recipesInScope({ source: s.slug }).length,
    })),
  ];

  // On narrow screens the row can scroll sideways: keep the current source in view.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !current) return;
    nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label={t("sourceNav")}
      className="relative -mx-4 flex gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {items.map((item) => {
        const current = item.slug === active;
        return (
          <Link
            key={item.slug ?? "all"}
            href={`${sourceHref(item.slug)}${search}`}
            aria-current={current ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 border-transparent px-2.5 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
              current && "border-foreground text-foreground",
            )}
          >
            {item.name} <span className="text-xs opacity-60">{item.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}
