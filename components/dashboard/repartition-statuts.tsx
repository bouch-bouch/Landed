// =========================================================================
// Répartition par statut (Dashboard)
// -------------------------------------------------------------------------
// Pour chacun des 8 statuts, une petite barre horizontale dont la longueur est
// proportionnelle au nombre de candidatures, avec la couleur du statut (charte).
// Des barres CSS simples suffisent : pas besoin de librairie de graphiques.
// =========================================================================

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  STATUTS,
  TON_PAR_STATUT,
  type Statut,
  type TonStatut,
} from "@/lib/candidatures/types";
import { useT } from "@/lib/i18n/contexte";

// Couleur de remplissage des barres, selon le « ton » du statut (charte).
const COULEUR_PAR_TON: Record<TonStatut, string> = {
  neutre: "bg-muted-foreground/50",
  info: "bg-info",
  attention: "bg-warning",
  succes: "bg-success",
  danger: "bg-danger",
};

export function RepartitionStatuts({
  parStatut,
  pretes,
}: {
  parStatut: Record<Statut, number>;
  pretes: boolean;
}) {
  const t = useT();
  // La barre la plus longue sert d'échelle (au moins 1 pour éviter /0).
  const maximum = Math.max(1, ...STATUTS.map((statut) => parStatut[statut]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Répartition par statut")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5">
        {STATUTS.map((statut) => {
          const valeur = parStatut[statut];
          // Largeur de la barre en pourcentage de la plus haute valeur.
          const largeur = pretes ? (valeur / maximum) * 100 : 0;
          const couleur = COULEUR_PAR_TON[TON_PAR_STATUT[statut]];

          return (
            <div key={statut} className="flex items-center gap-3">
              {/* Nom du statut + point de couleur */}
              <div className="flex w-28 shrink-0 items-center gap-2">
                <span className={cn("size-1.5 shrink-0 rounded-full", couleur)} />
                <span className="truncate text-sm text-foreground/80">
                  {t(statut)}
                </span>
              </div>

              {/* Piste + barre de remplissage */}
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", couleur)}
                  style={{ width: `${largeur}%` }}
                />
              </div>

              {/* Compteur */}
              <span className="w-8 shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
                {pretes ? valeur : "—"}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
