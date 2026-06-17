// =========================================================================
// Page Candidatures (URL « /candidatures »)
// -------------------------------------------------------------------------
// Pour l'instant : un titre, un bouton « Ajouter une candidature » (sans
// action) et un tableau VIDE avec les colonnes prévues. Le formulaire d'ajout
// et les vraies données seront ajoutés en Phase 1.
// =========================================================================

import { Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Colonnes du tableau de candidatures.
const colonnes = [
  "Entreprise",
  "Poste",
  "Statut",
  "Date de candidature",
  "Prochaine action",
];

export default function CandidaturesPage() {
  return (
    <div>
      <PageHeader
        title="Candidatures"
        description="Toutes vos candidatures, au même endroit."
        action={
          // Bouton sans action pour l'instant (Phase 1 : ouvrira un formulaire)
          <Button>
            <Plus className="size-4" />
            Ajouter une candidature
          </Button>
        }
      />

      {/* Tableau présenté dans une carte blanche pour le contraste avec la crème */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {colonnes.map((colonne) => (
                <TableHead key={colonne}>{colonne}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Le tableau est vide : on affiche un message d'attente sur toute
                la largeur des colonnes. */}
            <TableRow>
              <TableCell
                colSpan={colonnes.length}
                className="py-16 text-center text-sm text-muted-foreground"
              >
                Aucune candidature pour le moment.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
