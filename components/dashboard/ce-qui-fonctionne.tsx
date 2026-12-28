// =========================================================================
// « Ce qui fonctionne » (Dashboard) : réponses et entretiens par source et par CV
// =========================================================================

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  NB_MIN_POURCENTAGE,
  type Efficacite,
  type LigneEfficacite,
} from "@/lib/candidatures/efficacite";
import { cn } from "@/lib/utils";

export function CeQuiFonctionne({ efficacite }: { efficacite: Efficacite }) {
  const { envoyees, parSource, parCv } = efficacite;
  if (envoyees < NB_MIN_POURCENTAGE) return null; // Trop peu pour en tirer quelque chose
  return (
    <Card>
      <CardHeader>
        <CardTitle>Ce qui fonctionne</CardTitle>
        <p className="text-xs text-muted-foreground">
          Sur vos candidatures envoyées. Le pourcentage apparaît à partir de{" "}
          {NB_MIN_POURCENTAGE} envois.
        </p>
      </CardHeader>
      <CardContent
        className={cn(
          "grid grid-cols-1 gap-8",
          parCv.length > 0 && "lg:grid-cols-2",
        )}
      >
        <Tableau titre="Source" lignes={parSource} />
        {parCv.length > 0 && <Tableau titre="CV" lignes={parCv} />}
      </CardContent>
    </Card>
  );
}

function Tableau({
  titre,
  lignes,
}: {
  titre: string;
  lignes: LigneEfficacite[];
}) {
  return (
    <table className="w-full table-fixed self-start text-sm">
      <thead>
        <tr className="border-b border-border text-xs text-muted-foreground">
          <th className="pb-2 text-left font-medium">{titre}</th>
          <th className="w-14 pb-2 sm:w-16 text-right font-medium">Envois</th>
          <th className="w-20 pb-2 sm:w-24 text-right font-medium">Réponses</th>
          <th className="w-20 pb-2 sm:w-24 text-right font-medium">Entretiens</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr
            key={ligne.libelle}
            className="border-b border-border/60 last:border-0"
          >
            <td className="truncate py-2 pr-2" title={ligne.libelle}>
              {ligne.libelle}
            </td>
            <td className="py-2 text-right tabular-nums">{ligne.envoyees}</td>
            <Part valeur={ligne.reponses} total={ligne.envoyees} />
            <Part valeur={ligne.entretiens} total={ligne.envoyees} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Part({ valeur, total }: { valeur: number; total: number }) {
  return (
    <td className="py-2 text-right tabular-nums">
      {valeur}
      {total >= NB_MIN_POURCENTAGE && (
        <span className="ml-1.5 text-xs text-muted-foreground">
          {Math.round((valeur / total) * 100)} %
        </span>
      )}
    </td>
  );
}
