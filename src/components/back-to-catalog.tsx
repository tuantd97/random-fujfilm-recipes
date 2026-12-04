"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link, useRouter } from "@/i18n/navigation";

/** Stored without the locale prefix, so it works after switching language. */
export const CATALOG_URL_KEY = "catalog-url";

/** Back to the list the user came from: same brand page, same filters. */
export function BackToCatalog() {
  const router = useRouter();
  const t = useTranslations("Detail");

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
      {t("back")}
    </Link>
  );
}
