// =========================================================================
// Page « Confidentialité » (URL « /confidentialite »)
// -------------------------------------------------------------------------
// Page PUBLIQUE, lisible sans être connecté (exigée par Google pour la
// connexion Gmail). Elle décrit ce que fait RÉELLEMENT le code : toute
// évolution qui touche aux données (nouveau service, nouvelle information lue
// ou enregistrée…) doit être reportée dans les DEUX langues, avec la date de mise
// à jour : components/confidentialite/francais.tsx et anglais.tsx.
// =========================================================================

import type { Metadata } from "next";
import Link from "next/link";
import { ConfidentialiteAnglais } from "@/components/confidentialite/anglais";
import { ConfidentialiteFrancais } from "@/components/confidentialite/francais";
import { BoutonLangue } from "@/components/layout/bouton-langue";
import { lireLangue, lireT } from "@/lib/i18n/serveur";

export async function generateMetadata(): Promise<Metadata> {
  const t = await lireT();
  return {
    title: t("Confidentialité — Landed"),
    description: t("Les données que Landed enregistre, pourquoi, et vos choix."),
  };
}

export default async function ConfidentialitePage() {
  const langue = await lireLangue();
  return (
    <main className="relative mx-auto max-w-2xl px-6 py-12 sm:py-16">
      <BoutonLangue className="absolute top-12 right-6 sm:top-16" />
      <Link
        href="/"
        className="font-heading text-xl font-semibold tracking-tight text-foreground"
      >
        Landed
      </Link>

      {langue === "en" ? (
        <ConfidentialiteAnglais />
      ) : (
        <ConfidentialiteFrancais />
      )}
    </main>
  );
}
