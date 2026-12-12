"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { recipes, recipesInScope } from "@/lib/recipes";
import { sourceHref, sources, type SourceSlug } from "@/lib/sources";
import { cn } from "@/lib/utils";

/** "All" plus every recipe source, with how many recipes each has. */
function useSourceItems() {
  const tFilters = useTranslations("Filters");
  const tSources = useTranslations("Sources");
  return [
    { slug: undefined as SourceSlug | undefined, name: tFilters("all"), count: recipes.length },
    ...sources.map((s) => ({
      slug: s.slug as SourceSlug | undefined,
      name: tSources(`${s.slug}.name`),
      count: recipesInScope({ source: s.slug }).length,
    })),
  ];
}

/** On narrow screens the row can scroll sideways: keep the current source in view. */
function useKeepCurrentInView(active?: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = ref.current;
    const current = row?.querySelector<HTMLElement>("[data-current]");
    if (!row || !current) return;
    row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }, [active]);
  return ref;
}

const rowClass =
  "relative -mx-4 flex gap-1 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0";

const tabClass = (current: boolean) =>
  cn(
    "-mb-px shrink-0 cursor-pointer border-b-2 border-transparent px-2.5 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
    current && "border-foreground text-foreground",
  );

/** Tabs between the recipe source pages that carry the current filters along. */
export function SourceSwitcher({ active, search }: { active?: string; search: string }) {
  const t = useTranslations("Catalog");
  const items = useSourceItems();
  const ref = useKeepCurrentInView(active);

  return (
    <nav ref={ref} aria-label={t("sourceNav")} className={rowClass}>
      {items.map((item) => {
        const current = item.slug === active;
        return (
          <Link
            key={item.slug ?? "all"}
            href={`${sourceHref(item.slug)}${search}`}
            aria-current={current ? "page" : undefined}
            data-current={current || undefined}
            className={tabClass(current)}
          >
            {item.name} <span className="text-xs opacity-60">{item.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** The same tabs as a filter that stays on the page (home). */
export function SourceFilter({
  active,
  onChange,
}: {
  active?: string;
  onChange: (source?: SourceSlug) => void;
}) {
  const t = useTranslations("Catalog");
  const items = useSourceItems();
  const ref = useKeepCurrentInView(active);

  /** Arrow keys move the choice, as in any radio group. */
  function onKeyDown(e: React.KeyboardEvent) {
    // Leave shortcuts such as Alt+Left (browser Back) alone.
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const index = items.findIndex((item) => item.slug === active);
    const next = (index + step + items.length) % items.length;
    onChange(items[next].slug);
    ref.current?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  }

  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      role="radiogroup"
      aria-label={t("sourceNav")}
      onKeyDown={onKeyDown}
      className={rowClass}
    >
      {items.map((item) => {
        const current = item.slug === active;
        return (
          <button
            key={item.slug ?? "all"}
            type="button"
            role="radio"
            aria-checked={current}
            tabIndex={current ? 0 : -1}
            data-current={current || undefined}
            onClick={() => onChange(item.slug)}
            className={tabClass(current)}
          >
            {item.name} <span className="text-xs opacity-60">{item.count}</span>
          </button>
        );
      })}
    </div>
  );
}
