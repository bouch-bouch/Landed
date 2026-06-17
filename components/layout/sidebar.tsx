// =========================================================================
// Barre latérale de navigation
// -------------------------------------------------------------------------
// Affiche le nom « Landed » en haut, les onglets (Dashboard, Candidatures),
// et en bas l'email de l'utilisateur connecté + un bouton de déconnexion.
// L'onglet correspondant à la page actuelle est mis en évidence en orange.
// =========================================================================

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { navItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { creerClientNavigateur } from "@/lib/supabase/client";

export function Sidebar({ email }: { email: string }) {
  // URL de la page actuellement affichée (ex : "/" ou "/candidatures").
  const pathname = usePathname();
  const router = useRouter();

  // Déconnexion : on ferme la session Supabase puis on renvoie vers /login.
  async function seDeconnecter() {
    const supabase = creerClientNavigateur();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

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

      {/* Pied de la barre : email connecté + déconnexion (poussé tout en bas) */}
      <div className="mt-auto border-t border-sidebar-border p-3">
        {email && (
          <p
            className="truncate px-2 pb-2 text-xs text-muted-foreground"
            title={email}
          >
            {email}
          </p>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={seDeconnecter}
          className="w-full justify-start text-foreground/70 hover:text-foreground"
        >
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </div>
    </aside>
  );
}
