// =========================================================================
// Page introuvable (adresse inexistante)
// =========================================================================

import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { lireT } from "@/lib/i18n/serveur";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await lireT())("Page introuvable — Landed") };
}

export default async function PageIntrouvable() {
  const t = await lireT();
  return (
    <main className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {t("Page introuvable")}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Cette adresse ne correspond à aucune page de Landed.")}
      </p>
      <Button asChild className="mt-6">
        <Link href="/">{t("Retour à l'accueil")}</Link>
      </Button>
    </main>
  );
}
