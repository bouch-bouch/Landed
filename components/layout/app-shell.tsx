// =========================================================================
// AppShell — enveloppe générale de l'application
// -------------------------------------------------------------------------
// Place la barre latérale à gauche et la zone de contenu à droite.
// Toutes les pages sont affichées dans la zone de contenu (« children »).
// =========================================================================

import { Sidebar } from "@/components/layout/sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      {/* Barre latérale fixe à gauche */}
      <Sidebar />

      {/* Zone de contenu principale (les pages s'affichent ici) */}
      <main className="flex-1 px-10 py-10">
        {/* On limite la largeur du contenu pour un rendu aéré et éditorial */}
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
