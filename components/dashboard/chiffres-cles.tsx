// =========================================================================
// Chiffres clés du Dashboard (cartes du haut)
// -------------------------------------------------------------------------
// Cinq indicateurs synthétiques : total, en cours, entretiens, offres et
// relances à faire. La carte « Relances à faire » prend un accent orange dès
// qu'il y en a au moins une, pour attirer l'œil sur ce qui demande une action.
// =========================================================================

"use client";

import {
  Briefcase,
  Activity,
  Users,
  Award,
  BellRing,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { StatsDashboard } from "@/lib/candidatures/stats";
import { useT } from "@/lib/i18n/contexte";

type Chiffre = {
  label: string;
  valeur: number;
  icone: LucideIcon;
  // Accent orange si la valeur est > 0 (utilisé pour « Relances à faire »).
  accentSiPositif?: boolean;
};

export function ChiffresCles({
  stats,
  pretes,
}: {
  stats: StatsDashboard;
  pretes: boolean;
}) {
  const t = useT();
  const chiffres: Chiffre[] = [
    { label: t("Total candidatures"), valeur: stats.total, icone: Briefcase },
    { label: t("En cours"), valeur: stats.enCours, icone: Activity },
    { label: t("Entretiens"), valeur: stats.entretiens, icone: Users },
    { label: t("Offres"), valeur: stats.offres, icone: Award },
    {
      label: t("Relances à faire"),
      valeur: stats.relances,
      icone: BellRing,
      accentSiPositif: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
      {chiffres.map((chiffre) => {
        const accent = chiffre.accentSiPositif && pretes && chiffre.valeur > 0;
        const Icone = chiffre.icone;
        return (
          <Card
            key={chiffre.label}
            className={cn(accent && "ring-primary/30")}
          >
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {chiffre.label}
              </CardTitle>
              <Icone
                className={cn(
                  "size-4 shrink-0",
                  accent ? "text-primary" : "text-muted-foreground/60",
                )}
              />
            </CardHeader>
            <CardContent>
              <p
                className={cn(
                  "text-3xl font-semibold",
                  accent ? "text-primary" : "text-foreground",
                )}
              >
                {pretes ? chiffre.valeur : "—"}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
