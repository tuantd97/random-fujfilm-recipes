import { useTranslations } from "next-intl";

import { useRecipeText } from "@/hooks/use-recipe-text";
import { cn } from "@/lib/utils";
import { sourceOf, type Recipe } from "@/lib/recipes";

/** Compact, selectable summary of a recipe used in the top-3 lists. */
export function RecipePickCard({
  recipe,
  rank,
  reasons,
  ifSky,
  selected,
  onSelect,
}: {
  recipe: Recipe;
  rank: number;
  /** Keys of the `Reasons` messages; falls back to the recipe's own tags. */
  reasons?: string[];
  /** `Light` message key: this pick is for the less likely sky. */
  ifSky?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const filmSimulation = recipe.settings.find((s) => s.name === "Film Simulation")?.value;
  const t = useTranslations("Detail");
  const tReasons = useTranslations("Reasons");
  const tSources = useTranslations("Sources");
  const tSky = useTranslations("Sky");
  const tLight = useTranslations("Light");
  const sourceKey = `${sourceOf(recipe)}.name`;
  const text = useRecipeText();
  const emulates = text.emulates(recipe);
  const chips =
    reasons && reasons.length > 0
      ? reasons.map((key) => tReasons(key))
      : recipe.scenes.map(text.tagName);

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "group flex h-full w-full flex-col gap-2 rounded-xl border bg-card p-4 text-left transition-all outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && "border-foreground/60 ring-1 ring-foreground/60",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold",
            selected && "bg-primary text-primary-foreground",
          )}
        >
          {rank}
        </span>
        {filmSimulation && (
          <span className="truncate font-mono text-xs text-muted-foreground">{filmSimulation}</span>
        )}
        {tSources.has(sourceKey) && (
          <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
            {tSources(sourceKey)}
          </span>
        )}
      </div>
      <div>
        <p className="leading-snug font-semibold">{recipe.name}</p>
        {emulates && emulates !== recipe.name && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {t("emulates", { film: emulates })}
          </p>
        )}
      </div>
      {ifSky && (
        <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
          {tSky("ifSky", { sky: tLight(ifSky) })}
        </p>
      )}
      <ul className="mt-auto flex flex-wrap gap-1 pt-1">
        {chips.map((chip) => (
          <li
            key={chip}
            className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground"
          >
            {chip}
          </li>
        ))}
      </ul>
    </button>
  );
}
