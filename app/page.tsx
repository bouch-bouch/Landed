// =========================================================================
// Page Dashboard (page d'accueil, URL « / »)
// -------------------------------------------------------------------------
// Pour l'instant : un titre et 4 cartes « placeholder » vides, prêtes à
// accueillir de futures statistiques (Phase 1).
// =========================================================================

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

// Cartes statistiques à venir. Les valeurs sont volontairement vides (« — »)
// car les vraies données seront branchées plus tard.
const statsPlaceholders = [
  { label: "Total candidatures" },
  { label: "En cours" },
  { label: "Entretiens" },
  { label: "Réponses reçues" },
];

export default function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Vue d'ensemble de vos candidatures. Les statistiques arriveront bientôt."
      />

      {/* Grille de cartes : 1 colonne sur mobile, 2 sur tablette, 4 sur grand écran */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statsPlaceholders.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Placeholder en attendant les vraies données */}
              <p className="text-3xl font-semibold text-foreground/30">—</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
