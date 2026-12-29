// =========================================================================
// AppShell — enveloppe générale de l'application
// -------------------------------------------------------------------------
// Place la barre latérale à gauche et la zone de contenu à droite. Sur
// téléphone, une barre avec un menu prend place au-dessus du contenu.
// Toutes les pages sont affichées dans la zone de contenu (« children »).
// =========================================================================

import { BoutonLangue } from "@/components/layout/bouton-langue";
import { Sidebar } from "@/components/layout/sidebar";

export function AppShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email: string; // Email de l'utilisateur connecté (affiché dans la barre latérale)
}) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Barre latérale à gauche (téléphone : menu en haut) */}
      <Sidebar email={email} />

      {/* Zone de contenu principale (les pages s'affichent ici) */}
      {/* « min-w-0 » : un tableau large défile dans son cadre au lieu d'élargir
          toute la page et de pousser les boutons hors de l'écran. */}
      <main className="relative w-full min-w-0 flex-1 px-4 py-6 md:w-auto md:px-10 md:py-10">
        {/* Téléphone : le bouton est dans la barre du haut (voir Sidebar) */}
        <BoutonLangue className="absolute top-2.5 right-4 max-md:hidden" />
        {/* On limite la largeur du contenu pour un rendu aéré et éditorial */}
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
