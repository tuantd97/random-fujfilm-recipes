import { Suspense } from "react";
import { useTranslations } from "next-intl";

import { RecipeExplorer } from "@/components/recipe-explorer";
import { findScene, findTag, recipes } from "@/lib/recipes";

async function Explorer({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]">["searchParams"];
}) {
  const { r, scene, tag } = await searchParams;
  const initialScene = findScene(typeof scene === "string" ? scene : undefined);
  const initialRecipe = typeof r === "string" ? recipes.find((x) => x.slug === r) : undefined;
  return (
    <RecipeExplorer
      initialSlug={initialRecipe?.slug}
      initialScene={initialScene?.slug}
      initialTag={findTag(typeof tag === "string" ? tag : undefined)?.slug}
    />
  );
}

function ExplorerSkeleton() {
  return (
    <div className="flex w-full flex-col gap-6">
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-20 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-40 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/[locale]">) {
  const t = useTranslations("Home");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("subtitle", { count: recipes.length })}
        </p>
      </div>

      <Suspense fallback={<ExplorerSkeleton />}>
        <Explorer searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
