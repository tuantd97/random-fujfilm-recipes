"use client";

import { useTranslations } from "next-intl";

import { FilterChip } from "@/components/filter-chip";
import { useRecipeText } from "@/hooks/use-recipe-text";
import { extraTags, recipesInScope, scenes } from "@/lib/recipes";

export type Scope = { scene?: string; tag?: string };

/**
 * The scene-category row plus a smaller row for the remaining recipe tags.
 * Tag counts are within the selected category; a category change that leaves
 * the selected tag empty drops the tag. With `source` and/or `brand`, counts
 * are within them.
 */
export function ScopeFilters({
  scene,
  tag,
  source,
  brand,
  onChange,
}: Scope & {
  source?: string;
  brand?: string;
  onChange: (next: Scope) => void;
}) {
  const t = useTranslations("Filters");
  const text = useRecipeText();

  function pickScene(next?: string) {
    const keepTag = tag && recipesInScope({ scene: next, tag, source, brand }).length > 0;
    onChange({ scene: next, tag: keepTag ? tag : undefined });
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label={t("scenes")} className="flex flex-wrap gap-2">
        <FilterChip active={!scene} onClick={() => pickScene(undefined)}>
          {t("all")} <span className="opacity-60">{recipesInScope({ source, brand }).length}</span>
        </FilterChip>
        {scenes.map((s) => {
          const count = recipesInScope({ scene: s.slug, source, brand }).length;
          const active = scene === s.slug;
          return (
            <FilterChip
              key={s.slug}
              active={active}
              disabled={count === 0 && !active}
              onClick={() => pickScene(s.slug)}
            >
              {text.sceneName(s.slug, s.name)} <span className="opacity-60">{count}</span>
            </FilterChip>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">{t("tagLabel")}</span>
        <div role="radiogroup" aria-label={t("tags")} className="contents">
          {extraTags.map((item) => {
            const count = recipesInScope({ scene, tag: item.slug, source, brand }).length;
            const active = tag === item.slug;
            return (
              <FilterChip
                key={item.slug}
                size="xs"
                active={active}
                disabled={count === 0 && !active}
                onClick={() => onChange({ scene, tag: active ? undefined : item.slug })}
              >
                {text.tagName(item.name)} <span className="opacity-60">{count}</span>
              </FilterChip>
            );
          })}
        </div>
      </div>
    </div>
  );
}
