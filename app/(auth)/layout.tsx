// =========================================================================
// Layout de la zone PUBLIQUE (connexion / inscription)
// -------------------------------------------------------------------------
// Pas de barre latérale ici : juste un encart centré sur le fond crème, avec
// le nom « Landed » au-dessus.
// =========================================================================

import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        {/* Nom du projet */}
        <h1 className="mb-8 text-center font-heading text-3xl font-semibold tracking-tight text-foreground">
          Landed
        </h1>
        {children}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link href="/confidentialite" className="hover:underline">
            Confidentialité
          </Link>
        </p>
      </div>
    </div>
  );
}
