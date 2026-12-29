// =========================================================================
// Entonnoir du pipeline (Dashboard)
// -------------------------------------------------------------------------
// Visualise la progression des candidatures par étapes cumulatives, déduites
// du statut ACTUEL (on ne stocke pas l'historique des étapes) :
//   Postulé +  →  Entretien +  →  Offre +  →  Accepté
// Chaque niveau = nombre de candidatures ayant atteint AU MOINS ce stade.
// On affiche aussi le taux de conversion d'une étape à la suivante, et, à part,
// les « sorties » (Refusé, Abandonné).
//
// Barres CSS simples (flex + largeur en %), pas de librairie de graphiques.
// =========================================================================

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { StatsDashboard } from "@/lib/candidatures/stats";
import type { Statut } from "@/lib/candidatures/types";
import { useT } from "@/lib/i18n/contexte";

// Une étape de l'entonnoir.
type Etape = {
  label: string;
  valeur: number;
  detail: Statut[]; // ce que le niveau regroupe (au survol)
  couleur: string; // couleur de la barre (charte)
  precedent: number | null; // valeur de l'étape précédente (pour la conversion)
};

export function EntonnoirPipeline({
  stats,
  pretes,
}: {
  stats: StatsDashboard;
  pretes: boolean;
}) {
  const t = useT();
  const etapes: Etape[] = [
    {
      label: t("Postulé +"),
      valeur: stats.postulePlus,
      detail: ["Postulé", "Relancé", "Entretien", "Offre reçue", "Accepté"],
      couleur: "bg-info",
      precedent: null,
    },
    {
      label: t("Entretien +"),
      valeur: stats.entretienPlus,
      detail: ["Entretien", "Offre reçue", "Accepté"],
      couleur: "bg-warning",
      precedent: stats.postulePlus,
    },
    {
      label: t("Offre +"),
      valeur: stats.offrePlus,
      detail: ["Offre reçue", "Accepté"],
      couleur: "bg-success",
      precedent: stats.entretienPlus,
    },
    {
      label: t("Accepté"),
      valeur: stats.acceptes,
      detail: ["Accepté"],
      couleur: "bg-success",
      precedent: stats.offrePlus,
    },
  ];

  // L'échelle des barres : le sommet de l'entonnoir (au moins 1 pour éviter /0).
  const sommet = Math.max(1, stats.postulePlus);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Entonnoir du pipeline")}</CardTitle>
        {/* Mention honnête : on déduit les étapes du statut actuel. */}
        <p className="text-xs text-muted-foreground">{t("Basé sur le statut actuel")}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {etapes.map((etape) => {
          const largeur = pretes ? (etape.valeur / sommet) * 100 : 0;
          // Taux de conversion depuis l'étape précédente (si elle existe et > 0).
          const conversion =
            etape.precedent && etape.precedent > 0
              ? Math.round((etape.valeur / etape.precedent) * 100)
              : null;

          return (
            <div key={etape.label}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className="text-sm font-medium text-foreground"
                  title={t("Inclut : {detail}", { detail: etape.detail.map((s) => t(s)).join(", ") })}
                >
                  {etape.label}
                </span>
                <div className="flex items-center gap-2">
                  {conversion !== null && (
                    <span
                      className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                      title={t("Taux de conversion depuis l'étape précédente")}
                    >
                      {conversion}%
                    </span>
                  )}
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {pretes ? etape.valeur : "—"}
                  </span>
                </div>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", etape.couleur)}
                  style={{ width: `${largeur}%` }}
                />
              </div>
            </div>
          );
        })}

        {/* Sorties : Refusé et Abandonné, présentés à part. */}
        <div className="mt-1 grid grid-cols-2 gap-3 border-t border-border pt-4">
          <Sortie
            label={t("Refusé")}
            valeur={pretes ? stats.refuses : "—"}
            couleurPoint="bg-danger"
          />
          <Sortie
            label={t("Abandonné")}
            valeur={pretes ? stats.abandonnes : "—"}
            couleurPoint="bg-muted-foreground/50"
          />
        </div>
      </CardContent>
    </Card>
  );
}

// Petit bloc « sortie » (Refusé / Abandonné).
function Sortie({
  label,
  valeur,
  couleurPoint,
}: {
  label: string;
  valeur: number | string;
  couleurPoint: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-2">
      <span className="flex items-center gap-2 text-sm text-foreground/80">
        <span className={cn("size-1.5 rounded-full", couleurPoint)} />
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums text-foreground">
        {valeur}
      </span>
    </div>
  );
}
