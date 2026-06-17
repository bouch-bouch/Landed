// =========================================================================
// Vue Dashboard — cartes de statistiques (page « / »)
// -------------------------------------------------------------------------
// Compte les vraies candidatures enregistrées et affiche 4 indicateurs :
//   - Total candidatures
//   - En cours (ni Accepté, ni Refusé, ni Abandonné)
//   - Entretiens (un statut d'entretien)
//   - Réponses reçues (l'entreprise a répondu, au-delà de « Postulé »)
// =========================================================================

"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useCandidatures } from "@/lib/candidatures/store";
import {
  STATUTS_ENTRETIEN,
  STATUTS_REPONSE_RECUE,
  STATUTS_TERMINES,
} from "@/lib/candidatures/types";

export function DashboardView() {
  const { candidatures, pretes } = useCandidatures();

  // Calcul des 4 indicateurs à partir de la liste réelle.
  const total = candidatures.length;
  const enCours = candidatures.filter(
    (c) => !STATUTS_TERMINES.includes(c.statut),
  ).length;
  const entretiens = candidatures.filter((c) =>
    STATUTS_ENTRETIEN.includes(c.statut),
  ).length;
  const reponses = candidatures.filter((c) =>
    STATUTS_REPONSE_RECUE.includes(c.statut),
  ).length;

  // Les 4 cartes à afficher.
  const cartes = [
    { label: "Total candidatures", valeur: total },
    { label: "En cours", valeur: enCours },
    { label: "Entretiens", valeur: entretiens },
    { label: "Réponses reçues", valeur: reponses },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Vue d'ensemble de vos candidatures."
      />

      {/* Grille de cartes : 1 colonne sur mobile, 2 sur tablette, 4 sur grand écran */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cartes.map((carte) => (
          <Card key={carte.label}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {carte.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Tant que les données ne sont pas chargées, on affiche « — ». */}
              <p className="text-3xl font-semibold text-foreground">
                {pretes ? carte.valeur : "—"}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
