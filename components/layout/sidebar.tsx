// =========================================================================
// Barre latérale de navigation
// -------------------------------------------------------------------------
// Affiche le nom « Landed » en haut, puis les onglets (Dashboard,
// Candidatures). L'onglet correspondant à la page actuelle est mis en
// évidence en orange.
//
// « use client » est nécessaire car on lit l'URL active (usePathname).
// =========================================================================

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function Sidebar() {
  // URL de la page actuellement affichée (ex : "/" ou "/candidatures").
  const pathname = usePathname();

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* En-tête : nom du projet */}
      <div className="px-6 py-7">
        <Link
          href="/"
          className="font-heading text-2xl font-semibold tracking-tight text-foreground"
        >
          Landed
        </Link>
      </div>

      {/* Onglets de navigation */}
      <nav className="flex flex-col gap-1 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          // Un onglet est « actif » si l'URL correspond à sa destination.
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent font-medium text-primary"
                  : "text-foreground/70 hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {item.title}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
