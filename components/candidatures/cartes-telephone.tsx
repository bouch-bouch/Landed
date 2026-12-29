// =========================================================================
// Liste des candidatures sur téléphone : une carte par candidature
// -------------------------------------------------------------------------
// Remplace le tableau quand l'écran est étroit (voir tableau-view.tsx), avec les
// mêmes informations. Toucher la carte ouvre la candidature. La sélection
// multiple reste réservée au tableau.
// =========================================================================

"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NouvelleReponseBadge } from "@/components/candidatures/nouvelle-reponse-badge";
import { ProchainEntretienBadge } from "@/components/candidatures/prochain-entretien-badge";
import { RelanceBadge } from "@/components/candidatures/relance-badge";
import { StatutBadge } from "@/components/candidatures/statut-badge";
import { etatRelanceCandidature } from "@/lib/candidatures/filtres";
import type { Candidature } from "@/lib/candidatures/types";
import { cn } from "@/lib/utils";
import { dateComplete } from "@/lib/i18n/dates";
import { useT } from "@/lib/i18n/contexte";

type Props = {
  candidatures: Candidature[];
  nomParDossierId: Map<string, string>;
  aujourdhui: string;
  
  onModifier: (candidature: Candidature) => void;
  onSupprimer: (candidature: Candidature) => void;
};

export function CartesTelephone({
  candidatures,
  nomParDossierId,
  aujourdhui,
  
  onModifier,
  onSupprimer,
}: Props) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-3">
      {candidatures.map((candidature) => {
        const etat = etatRelanceCandidature(candidature, aujourdhui);
        const commentaire = candidature.notes.trim();
        const precisions = [
          candidature.dossierId && nomParDossierId.get(candidature.dossierId),
          candidature.dateCandidature &&
            dateComplete(candidature.dateCandidature, t.langue),
        ].filter(Boolean);
        return (
          <li
            key={candidature.id}
            className={cn(
              "rounded-lg border border-border bg-card",
              // Même accent de relance que dans le tableau.
              etat === "retard" && "border-l-2 border-l-danger",
              etat === "aujourdhui" && "border-l-2 border-l-warning",
            )}
          >
            <button
              type="button"
              onClick={() => onModifier(candidature)}
              className="block w-full rounded-lg px-4 pt-3 pb-1 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-medium wrap-anywhere">
                  {candidature.entreprise}
                </span>
                <span className="shrink-0">
                  <StatutBadge statut={candidature.statut} />
                </span>
              </span>
              <span className="mt-0.5 block wrap-anywhere">
                {candidature.poste}
              </span>
              {precisions.length > 0 && (
                <span className="mt-1 block text-xs wrap-anywhere text-muted-foreground">
                  {precisions.join(" · ")}
                </span>
              )}
              <ProchainEntretienBadge candidature={candidature} />
              <NouvelleReponseBadge candidatureId={candidature.id} />
              {candidature.prochaineAction && (
                <span className="mt-2 block wrap-anywhere text-foreground/80">
                  → {candidature.prochaineAction}
                </span>
              )}
              {commentaire && (
                <span className="mt-2 line-clamp-2 text-xs wrap-anywhere text-muted-foreground">
                  {commentaire}
                </span>
              )}
            </button>

            <div className="flex items-center justify-between pr-1.5 pb-1 pl-4">
              <RelanceBadge
                candidature={candidature}
                aujourdhui={aujourdhui}
                avecDate
              />
              <div className="ml-auto flex items-center">
                {candidature.lienOffre && (
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("Voir l'offre de {entreprise}", { entreprise: candidature.entreprise })}
                  >
                    <a
                      href={candidature.lienOffre}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-4 text-muted-foreground" />
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("Supprimer la candidature {entreprise}", { entreprise: candidature.entreprise })}
                  onClick={() => onSupprimer(candidature)}
                >
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
