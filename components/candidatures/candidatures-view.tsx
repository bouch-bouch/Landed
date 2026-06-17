// =========================================================================
// Vue Candidatures — partie interactive de la page « /candidatures »
// -------------------------------------------------------------------------
// Regroupe :
//   - le bouton « Ajouter une candidature »,
//   - le tableau des candidatures (clic sur une ligne = modifier),
//   - le formulaire d'ajout/modification,
//   - la confirmation avant suppression.
// =========================================================================

"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StatutBadge } from "@/components/candidatures/statut-badge";
import { CandidatureFormDialog } from "@/components/candidatures/candidature-form-dialog";
import { useCandidatures } from "@/lib/candidatures/store";
import type { Candidature, CandidatureSansId } from "@/lib/candidatures/types";

// Colonnes affichées dans le tableau (+ une colonne d'actions à la fin).
const colonnes = [
  "Entreprise",
  "Poste",
  "Statut",
  "Date de candidature",
  "Prochaine action",
];

// Transforme une date "AAAA-MM-JJ" en "JJ/MM/AAAA" pour l'affichage.
// Renvoie un tiret si la date est absente.
function formaterDate(date: string): string {
  if (!date) return "—";
  const [annee, mois, jour] = date.split("-");
  if (!annee || !mois || !jour) return date;
  return `${jour}/${mois}/${annee}`;
}

export function CandidaturesView() {
  const { candidatures, pretes, ajouter, modifier, supprimer } =
    useCandidatures();

  // Ouverture du formulaire + candidature en cours d'édition (null = ajout).
  const [formOpen, setFormOpen] = useState(false);
  const [candidatureEnCours, setCandidatureEnCours] =
    useState<Candidature | null>(null);

  // Candidature dont on demande la suppression (null = pas de demande).
  const [candidatureASupprimer, setCandidatureASupprimer] =
    useState<Candidature | null>(null);

  // Ouvre le formulaire en mode AJOUT.
  function ouvrirAjout() {
    setCandidatureEnCours(null);
    setFormOpen(true);
  }

  // Ouvre le formulaire en mode MODIFICATION sur une candidature donnée.
  function ouvrirModification(candidature: Candidature) {
    setCandidatureEnCours(candidature);
    setFormOpen(true);
  }

  // Enregistre le formulaire : ajout ou modification selon le mode.
  function enregistrer(donnees: CandidatureSansId) {
    if (candidatureEnCours) {
      modifier(candidatureEnCours.id, donnees);
    } else {
      ajouter(donnees);
    }
  }

  // Confirme et exécute la suppression.
  function confirmerSuppression() {
    if (candidatureASupprimer) {
      supprimer(candidatureASupprimer.id);
      setCandidatureASupprimer(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Candidatures"
        description="Toutes vos candidatures, au même endroit."
        action={
          <Button onClick={ouvrirAjout}>
            <Plus className="size-4" />
            Ajouter une candidature
          </Button>
        }
      />

      {/* Tableau présenté dans une carte blanche pour contraster avec la crème */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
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
            {/* Cas 1 : chargement en cours (lecture du navigateur). */}
            {!pretes && (
              <TableRow>
                <TableCell
                  colSpan={colonnes.length + 1}
                  className="py-16 text-center text-sm text-muted-foreground"
                >
                  Chargement…
                </TableCell>
              </TableRow>
            )}

            {/* Cas 2 : aucune candidature enregistrée. */}
            {pretes && candidatures.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={colonnes.length + 1}
                  className="py-16 text-center text-sm text-muted-foreground"
                >
                  Aucune candidature pour le moment. Cliquez sur « Ajouter une
                  candidature » pour commencer.
                </TableCell>
              </TableRow>
            )}

            {/* Cas 3 : la liste des candidatures. */}
            {pretes &&
              candidatures.map((candidature) => (
                <TableRow
                  key={candidature.id}
                  onClick={() => ouvrirModification(candidature)}
                  className="cursor-pointer"
                >
                  <TableCell className="font-medium">
                    {candidature.entreprise}
                  </TableCell>
                  <TableCell>{candidature.poste}</TableCell>
                  <TableCell>
                    <StatutBadge statut={candidature.statut} />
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
                        setCandidatureASupprimer(candidature);
                      }}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      {/* Formulaire d'ajout / de modification */}
      <CandidatureFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        candidatureInitiale={candidatureEnCours}
        onEnregistrer={enregistrer}
      />

      {/* Confirmation avant suppression */}
      <AlertDialog
        open={candidatureASupprimer !== null}
        onOpenChange={(open) => {
          if (!open) setCandidatureASupprimer(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette candidature ?</AlertDialogTitle>
            <AlertDialogDescription>
              {candidatureASupprimer
                ? `La candidature « ${candidatureASupprimer.poste} » chez ${candidatureASupprimer.entreprise} sera définitivement supprimée. Cette action est irréversible.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
