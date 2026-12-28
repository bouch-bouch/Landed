// =========================================================================
// Page introuvable (adresse inexistante)
// =========================================================================

import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page introuvable — Landed" };

export default function PageIntrouvable() {
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Page introuvable
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Cette adresse ne correspond à aucune page de Landed.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
