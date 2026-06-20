// =========================================================================
// Vue Candidatures — partie interactive de la page « /candidatures »
// -------------------------------------------------------------------------
// La navigation par dossier est maintenant gérée dans la barre latérale ;
// cette vue se contente de :
//   - lire le filtre dans l'URL (?dossier=…),
//   - afficher le titre adapté au filtre,
//   - afficher le tableau filtré,
//   - gérer l'ajout / la modification / la suppression d'une candidature.
//
// Valeurs possibles du paramètre « dossier » :
//   - absent  → toutes les candidatures (y compris celles sans dossier)
//   - <uuid>  → uniquement les candidatures de ce dossier
// =========================================================================

"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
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
import { useDossiers } from "@/lib/dossiers/store";
import type { Candidature, CandidatureSansId } from "@/lib/candidatures/types";

// Colonnes affichées dans le tableau (+ une colonne d'actions à la fin).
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

export function CandidaturesView() {
  const {
    candidatures,
    pretes,
    ajouter,
    modifier,
    supprimer,
    supprimerPlusieurs,
  } = useCandidatures();
  const { dossiers } = useDossiers();

  // Lecture du filtre depuis l'URL (null = « Tous »).
  const searchParams = useSearchParams();
  const dossierParam = searchParams?.get("dossier") ?? null;

  // Ouverture du formulaire + candidature en cours d'édition (null = ajout).
  const [formOpen, setFormOpen] = useState(false);
  const [candidatureEnCours, setCandidatureEnCours] =
    useState<Candidature | null>(null);

  // Candidature dont on demande la suppression (null = pas de demande).
  const [candidatureASupprimer, setCandidatureASupprimer] =
    useState<Candidature | null>(null);

  // Sélection multiple : ensemble des identifiants cochés.
  // (Set pour rendre add/has/delete instantanés même avec beaucoup de lignes.)
  const [selection, setSelection] = useState<Set<string>>(new Set());

  // Demande de suppression en masse (false = pas de demande en cours).
  const [confirmerSuppressionMultiple, setConfirmerSuppressionMultiple] =
    useState(false);

  // Table d'accès rapide « id de dossier » → « nom de dossier »,
  // pour la colonne « Dossier » du tableau ET pour le titre de la page.
  const nomParDossierId = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of dossiers) map.set(d.id, d.nom);
    return map;
  }, [dossiers]);

  // Application du filtre.
  const candidaturesAffichees = useMemo(() => {
    if (!dossierParam) return candidatures;
    return candidatures.filter((c) => c.dossierId === dossierParam);
  }, [candidatures, dossierParam]);

  // À chaque changement de filtre (dossier), on remet la sélection à zéro :
  // on évite de garder cochées des candidatures qui ne sont plus affichées.
  useEffect(() => {
    setSelection(new Set());
  }, [dossierParam]);

  // Sélection effective restreinte aux candidatures actuellement visibles.
  // Une candidature peut disparaître de la vue (déplacée, supprimée…) alors
  // que son id reste dans le Set : on ne la compte plus.
  const idsSelectionnesVisibles = useMemo(() => {
    return candidaturesAffichees
      .filter((c) => selection.has(c.id))
      .map((c) => c.id);
  }, [candidaturesAffichees, selection]);

  const nombreSelectionne = idsSelectionnesVisibles.length;

  // État visuel de la case « Tout sélectionner » de l'en-tête :
  //   - true            → toutes les lignes visibles sont cochées
  //   - "indeterminate" → quelques-unes seulement
  //   - false           → aucune
  const etatToutSelectionner: boolean | "indeterminate" =
    candidaturesAffichees.length > 0 &&
    nombreSelectionne === candidaturesAffichees.length
      ? true
      : nombreSelectionne > 0
        ? "indeterminate"
        : false;

  // Titre et description adaptés au filtre courant.
  const { titre, description } = useMemo(() => {
    if (!dossierParam) {
      return {
        titre: "Candidatures",
        description: "Toutes vos candidatures, au même endroit.",
      };
    }
    const nom = nomParDossierId.get(dossierParam);
    return {
      titre: nom ?? "Dossier",
      description: nom
        ? `Candidatures du dossier « ${nom} ».`
        : "Ce dossier n'existe plus.",
    };
  }, [dossierParam, nomParDossierId]);

  function ouvrirAjout() {
    setCandidatureEnCours(null);
    setFormOpen(true);
  }

  function ouvrirModification(candidature: Candidature) {
    setCandidatureEnCours(candidature);
    setFormOpen(true);
  }

  function enregistrer(donnees: CandidatureSansId) {
    if (candidatureEnCours) {
      modifier(candidatureEnCours.id, donnees);
    } else {
      ajouter(donnees);
    }
  }

  function confirmerSuppression() {
    if (candidatureASupprimer) {
      supprimer(candidatureASupprimer.id);
      setCandidatureASupprimer(null);
    }
  }

  // Coche / décoche une ligne donnée.
  function basculerLigne(id: string, coche: boolean) {
    setSelection((prev) => {
      const nouveau = new Set(prev);
      if (coche) nouveau.add(id);
      else nouveau.delete(id);
      return nouveau;
    });
  }

  // Coche / décoche toutes les candidatures ACTUELLEMENT AFFICHÉES.
  // Une candidature cochée d'un précédent filtre (hypothétique) resterait
  // intacte, mais en pratique on remet la sélection à zéro à chaque filtre.
  function basculerToutSelectionner(coche: boolean) {
    setSelection((prev) => {
      const nouveau = new Set(prev);
      for (const c of candidaturesAffichees) {
        if (coche) nouveau.add(c.id);
        else nouveau.delete(c.id);
      }
      return nouveau;
    });
  }

  // Lance réellement la suppression en lot (après confirmation).
  function executerSuppressionMultiple() {
    supprimerPlusieurs(idsSelectionnesVisibles);
    setSelection(new Set());
    setConfirmerSuppressionMultiple(false);
  }

  // Libellé respectant l'accord singulier / pluriel.
  function libelleCandidatures(n: number): string {
    return n === 1 ? "1 candidature" : `${n} candidatures`;
  }

  return (
    <div>
      <PageHeader
        title={titre}
        description={description}
        action={
          <Button onClick={ouvrirAjout}>
            <Plus className="size-4" />
            Ajouter une candidature
          </Button>
        }
      />

      {/* Barre de sélection : apparaît uniquement si au moins une ligne est
          cochée. Donne le compte et propose la suppression en lot ou la
          déselection rapide. */}
      {nombreSelectionne > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-accent/40 px-4 py-2.5">
          <span className="text-sm text-foreground">
            <span className="font-medium">
              {libelleCandidatures(nombreSelectionne)}
            </span>{" "}
            sélectionnée{nombreSelectionne > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelection(new Set())}
            >
              Annuler la sélection
            </Button>
            <Button
              size="sm"
              onClick={() => setConfirmerSuppressionMultiple(true)}
              className="bg-danger text-white hover:bg-danger/90"
            >
              <Trash2 className="size-4" />
              Supprimer la sélection ({nombreSelectionne})
            </Button>
          </div>
        </div>
      )}

      {/* Tableau présenté dans une carte blanche */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {/* Case « Tout sélectionner » : ne sélectionne QUE les
                  candidatures actuellement affichées (filtrées par dossier). */}
              <TableHead className="w-10">
                <Checkbox
                  checked={etatToutSelectionner}
                  onCheckedChange={(coche) =>
                    basculerToutSelectionner(coche === true)
                  }
                  disabled={candidaturesAffichees.length === 0}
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
            {pretes && candidaturesAffichees.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={colonnes.length + 2}
                  className="py-16 text-center text-sm text-muted-foreground"
                >
                  {candidatures.length === 0
                    ? "Aucune candidature pour le moment. Cliquez sur « Ajouter une candidature » pour commencer."
                    : "Aucune candidature dans ce dossier."}
                </TableCell>
              </TableRow>
            )}

            {/* Cas 3 : la liste filtrée. */}
            {pretes &&
              candidaturesAffichees.map((candidature) => {
                const estCochee = selection.has(candidature.id);
                return (
                  <TableRow
                    key={candidature.id}
                    onClick={() => ouvrirModification(candidature)}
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
                          basculerLigne(candidature.id, coche === true)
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
                          setCandidatureASupprimer(candidature);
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

      {/* Formulaire d'ajout / de modification */}
      <CandidatureFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        candidatureInitiale={candidatureEnCours}
        onEnregistrer={enregistrer}
      />

      {/* Confirmation avant suppression d'une candidature */}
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

      {/* Confirmation avant suppression EN MASSE — on rappelle bien le nombre
          exact et le caractère définitif pour limiter les fausses manœuvres. */}
      <AlertDialog
        open={confirmerSuppressionMultiple}
        onOpenChange={setConfirmerSuppressionMultiple}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer {libelleCandidatures(nombreSelectionne)} ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Vous êtes sur le point de supprimer définitivement{" "}
              {libelleCandidatures(nombreSelectionne)}. Cette action est{" "}
              <strong>irréversible</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={executerSuppressionMultiple}
              className="bg-danger text-white hover:bg-danger/90"
            >
              Supprimer {libelleCandidatures(nombreSelectionne)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
