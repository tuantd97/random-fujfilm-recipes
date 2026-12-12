"use client";

import { useState } from "react";
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useRecipeText } from "@/hooks/use-recipe-text";
import { Link } from "@/i18n/navigation";
import { filterHrefForTag, groupSettings, sourceOf, type Recipe } from "@/lib/recipes";

/** `Detail` message keys for the links to the original page, per source. */
const SOURCE_LINK_KEYS: Record<string, { read: string; view: string }> = {
  fujirecipes: { read: "readSource", view: "viewSource" },
  "arpit-phillips": { read: "readArpit", view: "viewArpit" },
  "boston-film": { read: "readBoston", view: "viewBoston" },
  custom: { read: "readCustom", view: "viewCustom" },
};

export function RecipeDetail({
  recipe,
  titleAs: Title = "h2",
  showPageLink = false,
}: {
  recipe: Recipe;
  /** Use "h1" when the card is the page's main content. */
  titleAs?: "h1" | "h2";
  /** Link to /recipes/[slug], for places that show the card inline. */
  showPageLink?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const t = useTranslations("Detail");
  const tGroups = useTranslations("SettingGroups");
  const text = useRecipeText();
  const tips = text.tips(recipe.slug);
  const emulates = text.emulates(recipe);
  const tSources = useTranslations("Sources");
  // Which wording fits the link to the original page.
  const source = sourceOf(recipe);
  const { read: readKey, view: viewKey } = SOURCE_LINK_KEYS[source] ?? SOURCE_LINK_KEYS.fujirecipes;

  /** The settings as plain text, in the language on screen. */
  function settingsText() {
    return [
      t("copyTitle", { name: recipe.name }),
      ...recipe.settings.map(
        (s) => `${text.settingName(s.name)}: ${text.settingValue(s.name, s.value)}`,
      ),
      t("copySource", { url: recipe.sourceUrl }),
    ].join("\n");
  }

  async function copySettings() {
    try {
      await navigator.clipboard.writeText(settingsText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (e.g. insecure context); nothing else to do.
    }
  }

  return (
    <Card className="w-full animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
      <CardHeader>
        {(emulates || tSources.has(`${source}.name`)) && (
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {emulates && t("emulates", { film: emulates })}
            {emulates && tSources.has(`${source}.name`) && " · "}
            {tSources.has(`${source}.name`) && tSources(`${source}.name`)}
          </p>
        )}
        <CardTitle className="text-2xl font-semibold sm:text-3xl">
          <Title>{recipe.name}</Title>
        </CardTitle>
        <CardDescription className="text-sm leading-relaxed">
          {text.description(recipe)}
        </CardDescription>
        <div className="flex flex-wrap gap-1.5 pt-2">
          {recipe.scenes.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              render={
                <Link href={filterHrefForTag(tag)} title={t("seeTag", { tag: text.tagName(tag) })} />
              }
              className="hover:bg-foreground/15"
            >
              {text.tagName(tag)}
            </Badge>
          ))}
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="grid gap-5 sm:grid-cols-2">
        {groupSettings(recipe.settings).map((group) => (
          <section key={group.label}>
            <h3 className="mb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase">
              {tGroups(group.label)}
            </h3>
            <dl className="divide-y rounded-lg border">
              {group.settings.map((s) => (
                <div key={s.name} className="flex items-baseline justify-between gap-4 px-3 py-2">
                  <dt className="text-muted-foreground">{text.settingName(s.name)}</dt>
                  <dd className="text-right font-mono font-medium">
                    {text.settingValue(s.name, s.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </CardContent>

      {tips && (
        <CardContent>
          <section className="rounded-lg bg-muted/50 p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
              <Lightbulb className="size-3.5" />
              {t("tips")}
            </h3>
            <p className="flex gap-2 text-sm">
              <Sun className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <span>
                <span className="font-medium">{t("bestFor")} </span>
                {tips.bestFor}
              </span>
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
              {tips.tips.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />
                  {tip}
                </li>
              ))}
            </ul>
            {tips.avoid && (
              <p className="mt-3 flex gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-orange-500" />
                <span>
                  <span className="font-medium">{t("avoid")} </span>
                  {tips.avoid}
                </span>
              </p>
            )}
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {t(readKey)}
              <ExternalLink className="size-3" />
            </a>
          </section>
        </CardContent>
      )}

      {recipe.cameras.length > 0 && (
        <CardContent>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
            <Camera className="size-3.5" />
            {t("cameras", { count: recipe.cameras.length })}
          </h3>
          <p className="font-mono text-xs leading-relaxed text-muted-foreground">
            {recipe.cameras.join(" · ")}
          </p>
        </CardContent>
      )}

      <CardFooter className="flex flex-wrap justify-between gap-2 border-t pb-(--card-spacing)">
        <Button variant="outline" onClick={copySettings}>
          {copied ? <Check /> : <Copy />}
          {copied ? t("copied") : t("copy")}
        </Button>
        <div className="flex flex-wrap gap-2">
          {showPageLink && (
            <Button
              variant="outline"
              render={<Link href={`/recipes/${recipe.slug}`} />}
              nativeButton={false}
            >
              {t("fullPage")}
              <ArrowRight />
            </Button>
          )}
          <Button
            variant="ghost"
            render={<a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
          >
            {t(viewKey)}
            <ExternalLink />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
