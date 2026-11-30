"use client";

import { FilterChip } from "@/components/filter-chip";
import { extraTags, recipes, recipesInScene, recipesInScope, scenes } from "@/lib/recipes";

export type Scope = { scene?: string; tag?: string };

/**
 * The scene-category row plus a smaller row for the remaining recipe tags.
 * Tag counts are within the selected category; a category change that leaves
 * the selected tag empty drops the tag.
 */
export function ScopeFilters({
  scene,
  tag,
  onChange,
}: Scope & {
  onChange: (next: Scope) => void;
}) {
  function pickScene(next?: string) {
    const keepTag = tag && recipesInScope({ scene: next, tag }).length > 0;
    onChange({ scene: next, tag: keepTag ? tag : undefined });
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Lọc theo điều kiện chụp" className="flex flex-wrap gap-2">
        <FilterChip active={!scene} onClick={() => pickScene(undefined)}>
          Tất cả <span className="opacity-60">{recipes.length}</span>
        </FilterChip>
        {scenes.map((s) => (
          <FilterChip key={s.slug} active={scene === s.slug} onClick={() => pickScene(s.slug)}>
            {s.name} <span className="opacity-60">{recipesInScene(s.slug).length}</span>
          </FilterChip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">Tag</span>
        <div role="radiogroup" aria-label="Lọc theo tag" className="contents">
          {extraTags.map((t) => {
            const count = recipesInScope({ scene, tag: t.slug }).length;
            const active = tag === t.slug;
            return (
              <FilterChip
                key={t.slug}
                size="xs"
                active={active}
                disabled={count === 0 && !active}
                onClick={() => onChange({ scene, tag: active ? undefined : t.slug })}
              >
                {t.name} <span className="opacity-60">{count}</span>
              </FilterChip>
            );
          })}
        </div>
      </div>
    </div>
  );
}
