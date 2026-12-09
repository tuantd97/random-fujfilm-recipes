import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WifiOff } from "lucide-react";

import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pwa");
  return { title: t("offlineTitle"), robots: { index: false } };
}

// Shown by the service worker when a page isn't saved on the device and there's no connection.
export default async function OfflinePage() {
  const t = await getTranslations("Pwa");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <WifiOff className="size-8 text-muted-foreground" />
      <h1 className="text-2xl font-bold tracking-tight">{t("offlineTitle")}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t("offlineBody")}</p>
      <div className="flex gap-4 text-sm">
        <Link href="/" className="underline underline-offset-4">
          {t("offlineHome")}
        </Link>
        <Link href="/recipes" className="underline underline-offset-4">
          {t("offlineRecipes")}
        </Link>
      </div>
    </main>
  );
}
