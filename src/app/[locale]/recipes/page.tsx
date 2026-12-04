import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { CatalogSkeleton } from "@/components/catalog-skeleton";
import { RecipeCatalog } from "@/components/recipe-catalog";
import { parseCatalogParams } from "@/lib/catalog-params";
import { recipes } from "@/lib/recipes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return { title: t("recipesTitle"), description: t("recipesDescription", { count: recipes.length }) };
}

async function Catalog({ searchParams }: { searchParams: PageProps<"/[locale]/recipes">["searchParams"] }) {
  const initialFilters = parseCatalogParams(await searchParams);
  // Remount when a link brings new filters (e.g. a tag badge), instead of keeping old state.
  return <RecipeCatalog key={JSON.stringify(initialFilters)} initialFilters={initialFilters} />;
}

export default function RecipesPage({ searchParams }: PageProps<"/[locale]/recipes">) {
  const t = useTranslations("Catalog");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("intro", { count: recipes.length })}
        </p>
      </div>

      <Suspense fallback={<CatalogSkeleton />}>
        <Catalog searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
