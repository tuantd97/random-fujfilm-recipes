import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CatalogSkeleton } from "@/components/catalog-skeleton";
import { RecipeCatalog } from "@/components/recipe-catalog";
import { parseCatalogParams } from "@/lib/catalog-params";
import { recipesInScope } from "@/lib/recipes";
import { findSource, sources } from "@/lib/sources";

type Props = PageProps<"/[locale]/recipes/source/[source]">;

export function generateStaticParams() {
  return sources.map((s) => ({ source: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const source = findSource((await params).source);
  if (!source) return {};
  const t = await getTranslations("Metadata");
  const tSources = await getTranslations("Sources");
  return {
    title: t("sourceTitle", { source: tSources(`${source.slug}.name`) }),
    description: tSources(`${source.slug}.description`),
  };
}

async function SourceContent({ params, searchParams }: Props) {
  const source = findSource((await params).source);
  if (!source) notFound();
  const t = await getTranslations("Catalog");
  const tSources = await getTranslations("Sources");

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t("sourceTitle", { source: tSources(`${source.slug}.name`) })}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {t("sourceCount", { count: recipesInScope({ source: source.slug }).length })}{" "}
          {tSources(`${source.slug}.description`)}
        </p>
      </div>
      <Suspense fallback={<CatalogSkeleton />}>
        <Catalog source={source.slug} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Catalog({
  source,
  searchParams,
}: {
  source: string;
  searchParams: Props["searchParams"];
}) {
  const initialFilters = parseCatalogParams(await searchParams);
  return (
    <RecipeCatalog
      key={`${source}:${JSON.stringify(initialFilters)}`}
      source={source}
      initialFilters={initialFilters}
    />
  );
}

export default function SourcePage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <Suspense fallback={<CatalogSkeleton />}>
        <SourceContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
