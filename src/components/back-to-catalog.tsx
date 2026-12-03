"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export const CATALOG_URL_KEY = "catalog-url";

/** Back to the list the user came from: same brand page, same filters. */
export function BackToCatalog() {
  const router = useRouter();

  return (
    <Link
      href="/recipes"
      onClick={(e) => {
        let url = "";
        try {
          url = sessionStorage.getItem(CATALOG_URL_KEY) ?? "";
        } catch {
          // No storage: fall back to the unfiltered list.
        }
        if (!url.startsWith("/recipes")) return;
        e.preventDefault();
        router.push(url);
      }}
      className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      Danh sách recipes
    </Link>
  );
}
