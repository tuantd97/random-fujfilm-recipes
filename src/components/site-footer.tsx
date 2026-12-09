import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { sourceHref, sources } from "@/lib/sources";

const INSTAGRAM = "https://www.instagram.com/tuan.tang.foto/";
const EXTERNAL = [
  { key: "weather", href: "https://open-meteo.com" },
  { key: "places", href: "https://www.bigdatacloud.com" },
] as const;

const linkClass = "transition-colors hover:text-foreground";

export function SiteFooter() {
  const t = useTranslations("Footer");
  const tNav = useTranslations("Nav");
  const tSources = useTranslations("Sources");

  return (
    <footer className="mt-8 border-t pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 text-sm text-muted-foreground">
        <div className="grid gap-8 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-semibold text-foreground">Random Fuji Recipe</p>
            <p className="mt-2 max-w-xs">{t("tagline")}</p>
          </div>

          <nav aria-label={t("explore")}>
            <h2 className="mb-2 text-xs font-medium tracking-wider uppercase">{t("explore")}</h2>
            <ul className="flex flex-col gap-1.5">
              <li>
                <Link href="/" className={linkClass}>
                  {tNav("home")}
                </Link>
              </li>
              <li>
                <Link href={sourceHref()} className={linkClass}>
                  {tNav("allRecipes")}
                </Link>
              </li>
              {sources.map((s) => (
                <li key={s.slug}>
                  <Link href={sourceHref(s.slug)} className={linkClass}>
                    {tSources(`${s.slug}.name`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="mb-2 text-xs font-medium tracking-wider uppercase">{t("credits")}</h2>
            <ul className="flex flex-col gap-1.5">
              {sources.map((s) => (
                <li key={s.slug}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    {tSources(`${s.slug}.name`)}
                  </a>
                </li>
              ))}
              {EXTERNAL.map(({ key, href }) => (
                <li key={key}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-1 border-t pt-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t.rich("madeBy", {
              ig: (chunks) => (
                <a
                  href={INSTAGRAM}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
          <p>{t("disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}
