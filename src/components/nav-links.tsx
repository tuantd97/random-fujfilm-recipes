"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, House, LibraryBig } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { brandHref, brands } from "@/lib/brands";
import { recipes, recipesInScope } from "@/lib/recipes";
import { cn } from "@/lib/utils";

const itemClass =
  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
const activeClass = "bg-muted text-foreground";

function HomeLink({ active }: { active: boolean }) {
  return (
    <Link
      href="/"
      aria-current={active ? "page" : undefined}
      className={cn(itemClass, active && activeClass)}
    >
      <House className="size-4" />
      Trang chủ
    </Link>
  );
}

function RecipesMenu({ pathname }: { pathname: string }) {
  const active = pathname.startsWith("/recipes");
  const entries = [
    { href: brandHref(), name: "Tất cả recipes", count: recipes.length },
    ...brands.map((b) => ({
      href: brandHref(b.slug),
      name: b.name,
      count: recipesInScope({ brand: b.slug }).length,
    })),
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(itemClass, "outline-none focus-visible:ring-3 focus-visible:ring-ring/50", active && activeClass)}
      >
        <LibraryBig className="size-4" />
        Recipes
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
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="flex items-center gap-1">
      <HomeLink active={pathname === "/"} />
      <RecipesMenu pathname={pathname} />
    </nav>
  );
}

/** Plain links without active state, shown while the pathname is unknown. */
export function NavLinksFallback() {
  return (
    <nav aria-label="Điều hướng chính" className="flex items-center gap-1">
      <HomeLink active={false} />
      <Link href="/recipes" className={itemClass}>
        <LibraryBig className="size-4" />
        Recipes
      </Link>
    </nav>
  );
}
