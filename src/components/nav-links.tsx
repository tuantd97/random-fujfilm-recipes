"use client";

import { ChevronDown, House, LibraryBig } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, usePathname } from "@/i18n/navigation";
import { recipes, recipesInScope } from "@/lib/recipes";
import { sourceHref, sources } from "@/lib/sources";
import { cn } from "@/lib/utils";

const itemClass =
  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
const activeClass = "bg-muted text-foreground";

function HomeLink({ active }: { active: boolean }) {
  const t = useTranslations("Nav");
  return (
    <Link
      href="/"
      aria-current={active ? "page" : undefined}
      className={cn(itemClass, active && activeClass)}
    >
      <House className="size-4" />
      <span className="hidden min-[420px]:inline">{t("home")}</span>
      <span className="sr-only min-[420px]:hidden">{t("home")}</span>
    </Link>
  );
}

function RecipesMenu({ pathname }: { pathname: string }) {
  const t = useTranslations("Nav");
  const tSources = useTranslations("Sources");
  const active = pathname.startsWith("/recipes");
  const entries = [
    { href: sourceHref(), name: t("allRecipes"), count: recipes.length },
    ...sources.map((s) => ({
      href: sourceHref(s.slug),
      name: tSources(`${s.slug}.name`),
      count: recipesInScope({ source: s.slug }).length,
    })),
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(itemClass, "outline-none focus-visible:ring-3 focus-visible:ring-ring/50", active && activeClass)}
      >
        <LibraryBig className="size-4" />
        {t("recipes")}
        <ChevronDown className="size-3.5 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {entries.map((entry, i) => (
          <div key={entry.href}>
            {i === 1 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              render={<Link href={entry.href} />}
              aria-current={pathname === entry.href ? "page" : undefined}
              className={cn("justify-between", pathname === entry.href && "bg-muted font-medium")}
            >
              {entry.name}
              <span className="text-xs text-muted-foreground">{entry.count}</span>
            </DropdownMenuItem>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function NavLinks() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("main")} className="flex items-center gap-1">
      <HomeLink active={pathname === "/"} />
      <RecipesMenu pathname={pathname} />
    </nav>
  );
}

/** Plain links without active state, shown while the pathname is unknown. */
export function NavLinksFallback() {
  const t = useTranslations("Nav");
  return (
    <nav aria-label={t("main")} className="flex items-center gap-1">
      <HomeLink active={false} />
      <Link href="/recipes" className={itemClass}>
        <LibraryBig className="size-4" />
        {t("recipes")}
      </Link>
    </nav>
  );
}
