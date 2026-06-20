// =========================================================================
// Vue Tableau — la liste des candidatures (cases à cocher + colonnes)
// -------------------------------------------------------------------------
// C'est la vue historique de la page Candidatures. Elle est rendue par
// « CandidaturesView » quand le paramètre d'URL « vue » vaut « tableau »
// (ou n'est pas renseigné).
//
// Toutes les données et tous les handlers sont fournis par le parent
// (« CandidaturesView »), qui orchestre le formulaire et les dialogues.
// =========================================================================

"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatutBadge } from "@/components/candidatures/statut-badge";
import { cn } from "@/lib/utils";
import type { Candidature } from "@/lib/candidatures/types";

// Colonnes affichées (+ une colonne d'actions à la fin, + la case à cocher
// au début, qui sont rendues à part).
const colonnes = [
  "Entreprise",
  "Poste",
  "Statut",
  "Dossier",
  "Date de candidature",
  "Prochaine action",
];

// Transforme une date "AAAA-MM-JJ" en "JJ/MM/AAAA" pour l'affichage.
function formaterDate(date: string): string {
  if (!date) return "—";
  const [annee, mois, jour] = date.split("-");
  if (!annee || !mois || !jour) return date;
  return `${jour}/${mois}/${annee}`;
}

type Props = {
  candidatures: Candidature[];
  // Le total (non filtré) sert à différencier « aucune candidature du tout »
  // de « aucune candidature dans ce dossier ».
  totalCandidatures: number;
  pretes: boolean;
  selection: Set<string>;
  etatToutSelectionner: boolean | "indeterminate";
  nomParDossierId: Map<string, string>;
  onToggleLigne: (id: string, coche: boolean) => void;
  onToggleTous: (coche: boolean) => void;
  onModifier: (candidature: Candidature) => void;
  onSupprimer: (candidature: Candidature) => void;
};

export function TableauView({
  candidatures,
  totalCandidatures,
  pretes,
  selection,
  etatToutSelectionner,
  nomParDossierId,
  onToggleLigne,
  onToggleTous,
  onModifier,
  onSupprimer,
}: Props) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            {/* Case « Tout sélectionner » : ne sélectionne QUE les
                candidatures actuellement affichées (filtrées par dossier). */}
            <TableHead className="w-10">
              <Checkbox
                checked={etatToutSelectionner}
                onCheckedChange={(coche) => onToggleTous(coche === true)}
                disabled={candidatures.length === 0}
                aria-label="Tout sélectionner"
              />
            </TableHead>
            {colonnes.map((colonne) => (
              <TableHead key={colonne}>{colonne}</TableHead>
            ))}
            {/* Colonne d'actions (sans titre visible) */}
            <TableHead className="w-12 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {/* Cas 1 : chargement en cours. */}
          {!pretes && (
            <TableRow>
              <TableCell
                colSpan={colonnes.length + 2}
                className="py-16 text-center text-sm text-muted-foreground"
              >
                Chargement…
              </TableCell>
            </TableRow>
          )}

          {/* Cas 2 : aucune candidature (selon le filtre). */}
          {pretes && candidatures.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={colonnes.length + 2}
                className="py-16 text-center text-sm text-muted-foreground"
              >
                {totalCandidatures === 0
                  ? "Aucune candidature pour le moment. Cliquez sur « Ajouter une candidature » pour commencer."
                  : "Aucune candidature dans ce dossier."}
              </TableCell>
            </TableRow>
          )}

          {/* Cas 3 : la liste filtrée. */}
          {pretes &&
            candidatures.map((candidature) => {
              const estCochee = selection.has(candidature.id);
              return (
                <TableRow
                  key={candidature.id}
                  onClick={() => onModifier(candidature)}
                  data-state={estCochee ? "selected" : undefined}
                  className={cn(
                    "cursor-pointer",
                    estCochee && "bg-accent/30 hover:bg-accent/50",
                  )}
                >
                  {/* Case à cocher : on stoppe la propagation pour ne pas
                      ouvrir le formulaire de modification en même temps. */}
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={estCochee}
                      onCheckedChange={(coche) =>
                        onToggleLigne(candidature.id, coche === true)
                      }
                      aria-label={`Sélectionner ${candidature.entreprise}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    {candidature.entreprise}
                  </TableCell>
                  <TableCell>{candidature.poste}</TableCell>
                  <TableCell>
                    <StatutBadge statut={candidature.statut} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {candidature.dossierId
                      ? (nomParDossierId.get(candidature.dossierId) ?? "—")
                      : "—"}
                  </TableCell>
                  <TableCell>
                    {formaterDate(candidature.dateCandidature)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {candidature.prochaineAction || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {/* Bouton supprimer : on stoppe la propagation pour ne pas
                        ouvrir le formulaire de modification en même temps. */}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Supprimer la candidature ${candidature.entreprise}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSupprimer(candidature);
                      }}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}
