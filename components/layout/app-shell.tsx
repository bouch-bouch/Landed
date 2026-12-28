// =========================================================================
// AppShell — enveloppe générale de l'application
// -------------------------------------------------------------------------
// Place la barre latérale à gauche et la zone de contenu à droite.
// Toutes les pages sont affichées dans la zone de contenu (« children »).
// =========================================================================

import { Sidebar } from "@/components/layout/sidebar";

export function AppShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email: string; // Email de l'utilisateur connecté (affiché dans la barre latérale)
}) {
  return (
    <div className="flex min-h-screen">
      {/* Barre latérale fixe à gauche */}
      <Sidebar email={email} />

      {/* Zone de contenu principale (les pages s'affichent ici) */}
      {/* « min-w-0 » : un tableau large défile dans son cadre au lieu d'élargir
          toute la page et de pousser les boutons hors de l'écran. */}
      <main className="flex-1 px-10 py-10 md:min-w-0">
        {/* On limite la largeur du contenu pour un rendu aéré et éditorial */}
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
