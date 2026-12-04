import { useLocale, useTranslations } from "next-intl";

import { descriptionOf, emulatesOf, getTips, tagSlug, type Recipe } from "@/lib/recipes";
import { translateSettingValue } from "@/lib/setting-values";

/** Recipe data in the current language. Works in client and sync server components. */
export function useRecipeText() {
  const locale = useLocale();
  const tTags = useTranslations("Tags");
  const tScenes = useTranslations("Scenes");
  const tSettings = useTranslations("SettingNames");

  // A newly scraped tag or scene without a translation keeps its English name.
  const tagName = (name: string) => (tTags.has(tagSlug(name)) ? tTags(tagSlug(name)) : name);

  return {
    locale,
    tagName,
    sceneName: (slug: string, fallback = slug) => (tScenes.has(slug) ? tScenes(slug) : fallback),
    settingName: (name: string) =>
      tSettings.has(tagSlug(name)) ? tSettings(tagSlug(name)) : name,
    settingValue: (name: string, value: string) => translateSettingValue(name, value, locale),
    description: (recipe: Recipe) => descriptionOf(recipe, locale),
    emulates: (recipe: Recipe) => emulatesOf(recipe, locale),
    tips: (slug: string) => getTips(slug, locale),
  };
}
