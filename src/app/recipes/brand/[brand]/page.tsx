import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogSkeleton } from "@/components/catalog-skeleton";
import { RecipeCatalog } from "@/components/recipe-catalog";
import { brands, findBrand } from "@/lib/brands";
import { parseCatalogParams } from "@/lib/catalog-params";
import { recipesInScope } from "@/lib/recipes";

type Props = PageProps<"/recipes/brand/[brand]">;

export function generateStaticParams() {
  return brands.map((b) => ({ brand: b.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = findBrand((await params).brand);
  if (!brand) return {};
  return { title: `Recipes ${brand.name}`, description: brand.description };
}

async function BrandContent({ params, searchParams }: Props) {
  const brand = findBrand((await params).brand);
  if (!brand) notFound();

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Recipes {brand.name}</h1>
        <p className="mt-1 text-muted-foreground">
          {recipesInScope({ brand: brand.slug }).length} recipes. {brand.description}
        </p>
      </div>
      <Suspense fallback={<CatalogSkeleton />}>
        <Catalog brand={brand.slug} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Catalog({
  brand,
  searchParams,
}: {
  brand: string;
  searchParams: Props["searchParams"];
}) {
  const initialFilters = parseCatalogParams(await searchParams);
  return (
    <RecipeCatalog
      key={`${brand}:${JSON.stringify(initialFilters)}`}
      brand={brand}
      initialFilters={initialFilters}
    />
  );
}

export default function BrandPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
      <Suspense fallback={<CatalogSkeleton />}>
        <BrandContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
