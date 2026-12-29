// =========================================================================
// Sélecteur de dossier du Dashboard
// -------------------------------------------------------------------------
// Permet de restreindre les statistiques à un dossier précis, ou de voir tous
// les dossiers à la fois. Le choix est inscrit dans l'URL (« ?dossier=<uuid> »),
// comme sur la page Candidatures : la vue est ainsi partageable et persistante.
// =========================================================================

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Folder } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDossiers } from "@/lib/dossiers/store";
import { useT } from "@/lib/i18n/contexte";

// Valeur sentinelle pour « Tous les dossiers » (le Select interdit la valeur "").
const VALEUR_TOUS = "__tous__";

export function SelecteurDossier({ dossierParam }: { dossierParam: string | null }) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { dossiers } = useDossiers();

  // Valeur courante du Select : l'uuid du dossier, ou la sentinelle « Tous ».
  const valeur = dossierParam ?? VALEUR_TOUS;

  // Change le dossier en mettant à jour l'URL (en conservant les autres
  // paramètres éventuels).
  function changer(nouvelle: string) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (nouvelle === VALEUR_TOUS) params.delete("dossier");
    else params.set("dossier", nouvelle);
    const query = params.toString();
    router.push(`/${query ? `?${query}` : ""}`);
  }

  return (
    <Select value={valeur} onValueChange={changer}>
      <SelectTrigger className="w-56" aria-label={t("Filtrer par dossier")}>
        <Folder className="size-4 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={VALEUR_TOUS}>{t("Tous les dossiers")}</SelectItem>
        {dossiers.map((dossier) => (
          <SelectItem key={dossier.id} value={dossier.id}>
            {dossier.nom}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
