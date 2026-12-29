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

import { Fragment } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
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
import { CartesTelephone } from "@/components/candidatures/cartes-telephone";
import { StatutBadge } from "@/components/candidatures/statut-badge";
import { NouvelleReponseBadge } from "@/components/candidatures/nouvelle-reponse-badge";
import { ProchainEntretienBadge } from "@/components/candidatures/prochain-entretien-badge";
import { RelanceBadge } from "@/components/candidatures/relance-badge";
import { etatRelanceCandidature } from "@/lib/candidatures/filtres";
import { useTelephone } from "@/lib/ecran";
import { cn } from "@/lib/utils";
import type { Candidature } from "@/lib/candidatures/types";
import { dateComplete } from "@/lib/i18n/dates";
import { aTraduire } from "@/lib/i18n/traduire";
import { useT } from "@/lib/i18n/contexte";

// Colonnes affichées (+ une colonne d'actions à la fin, + la case à cocher
// au début, qui sont rendues à part).
const colonnes = [
  aTraduire("Entreprise"),
  aTraduire("Poste"),
  aTraduire("Statut"),
  aTraduire("Dossier"),
  aTraduire("Date de candidature"),
  aTraduire("Prochaine action"),
  aTraduire("Relance"),
];

type Props = {
  candidatures: Candidature[];
  // Le total GÉNÉRAL (toutes candidatures) sert à différencier « aucune
  // candidature du tout » des autres cas vides.
  totalCandidatures: number;
  // Le total DANS LE PÉRIMÈTRE (après filtre dossier, mais avant recherche /
  // filtres / tri) : permet de distinguer « dossier vide » de « aucun
  // résultat pour ces filtres ».
  totalDansPerimetre: number;
  pretes: boolean;
  selection: Set<string>;
  etatToutSelectionner: boolean | "indeterminate";
  nomParDossierId: Map<string, string>;
  // Date du jour ("AAAA-MM-JJ") pour calculer l'état des relances.
  aujourdhui: string;
  onToggleLigne: (id: string, coche: boolean) => void;
  onToggleTous: (coche: boolean) => void;
  onModifier: (candidature: Candidature) => void;
  onSupprimer: (candidature: Candidature) => void;
};

export function TableauView({
  candidatures,
  totalCandidatures,
  totalDansPerimetre,
  pretes,
  selection,
  etatToutSelectionner,
  nomParDossierId,
  aujourdhui,
  onToggleLigne,
  onToggleTous,
  onModifier,
  onSupprimer,
}: Props) {
  const t = useT();
  // Téléphone : des cartes à la place du tableau, trop large. Les messages
  // « Chargement » et « Aucune candidature » restent ceux du tableau.
  const telephone = useTelephone();
  if (telephone && pretes && candidatures.length > 0) {
    return (
      <CartesTelephone
        candidatures={candidatures}
        nomParDossierId={nomParDossierId}
        aujourdhui={aujourdhui}
        onModifier={onModifier}
        onSupprimer={onSupprimer}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader className={cn(telephone && "hidden")}>
          <TableRow>
            {/* Case « Tout sélectionner » : ne sélectionne QUE les
                candidatures actuellement affichées (filtrées par dossier). */}
            <TableHead className="w-10">
              <Checkbox
                checked={etatToutSelectionner}
                onCheckedChange={(coche) => onToggleTous(coche === true)}
                disabled={candidatures.length === 0}
                aria-label={t("Tout sélectionner")}
              />
            </TableHead>
            {colonnes.map((colonne) => (
              <TableHead key={colonne}>{t(colonne)}</TableHead>
            ))}
            {/* Colonne d'actions (sans titre visible) */}
            <TableHead className="w-20 text-right">
              <span className="sr-only">{t("Actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {/* Cas 1 : chargement en cours. */}
          {!pretes && (
            <TableRow>
              <TableCell
                colSpan={colonnes.length + 2}
                className="px-4 py-16 text-center text-sm whitespace-normal text-muted-foreground"
              >
                {t("Chargement…")}
              </TableCell>
            </TableRow>
          )}

          {/* Cas 2 : aucune candidature (selon le filtre). */}
          {pretes && candidatures.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={colonnes.length + 2}
                className="px-4 py-16 text-center text-sm whitespace-normal text-muted-foreground"
              >
                {totalCandidatures === 0
                  ? t("Aucune candidature pour le moment. Cliquez sur « Ajouter une candidature » pour commencer.")
                  : totalDansPerimetre === 0
                    ? t("Aucune candidature dans ce dossier.")
                    : t("Aucune candidature ne correspond à votre recherche ou à vos filtres.")}
              </TableCell>
            </TableRow>
          )}

          {/* Cas 3 : la liste filtrée. */}
          {pretes &&
            candidatures.map((candidature) => {
              const estCochee = selection.has(candidature.id);
              const commentaire = candidature.notes.trim();
              // État de la relance (en ignorant les candidatures terminées)
              // → accent coloré à gauche de la ligne.
              const etat = etatRelanceCandidature(candidature, aujourdhui);
              const accentRelance =
                etat === "retard"
                  ? "border-l-2 border-l-danger"
                  : etat === "aujourdhui"
                    ? "border-l-2 border-l-warning"
                    : "border-l-2 border-l-transparent";
              return (
                <Fragment key={candidature.id}>
                  <TableRow
                    onClick={() => onModifier(candidature)}
                    data-state={estCochee ? "selected" : undefined}
                    className={cn(
                      "cursor-pointer",
                      // Avec un commentaire : pas de trait entre les deux
                      // lignes, et elles se colorent ensemble au survol.
                      commentaire && "border-b-0",
                      commentaire &&
                        !estCochee &&
                        "has-[+tr:hover]:bg-muted/50",
                      estCochee && "bg-accent/30 hover:bg-accent/50",
                    )}
                  >
                    {/* Case à cocher : on stoppe la propagation pour ne pas
                        ouvrir le formulaire de modification en même temps.
                        C'est aussi cette première cellule qui porte l'accent
                        coloré de relance (bordure gauche). */}
                    <TableCell
                      onClick={(e) => e.stopPropagation()}
                      className={accentRelance}
                    >
                      <Checkbox
                        checked={estCochee}
                        onCheckedChange={(coche) =>
                          onToggleLigne(candidature.id, coche === true)
                        }
                        aria-label={t("Sélectionner {entreprise}", { entreprise: candidature.entreprise })}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {candidature.entreprise}
                      <ProchainEntretienBadge candidature={candidature} />
                      <NouvelleReponseBadge candidatureId={candidature.id} />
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
                      {candidature.dateCandidature
                        ? dateComplete(candidature.dateCandidature, t.langue)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {candidature.prochaineAction || "—"}
                    </TableCell>
                    {/* Relance : date de la prochaine action, mise en évidence
                        selon qu'elle est en retard / aujourd'hui / à venir.
                        « — » s'il n'y a pas de relance à suivre (pas de date, ou
                        candidature terminée). */}
                    <TableCell>
                      {etat === "aucune" ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <RelanceBadge
                          candidature={candidature}
                          aujourdhui={aujourdhui}
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {/* Actions de la ligne : on stoppe la propagation pour ne
                          pas ouvrir le formulaire de modification en même temps. */}
                      <div className="flex items-center justify-end gap-0.5">
                        {/* « Voir l'offre » : visible seulement si un lien est
                            renseigné. Ouvre l'offre dans un nouvel onglet. */}
                        {candidature.lienOffre && (
                          <Button
                            asChild
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("Voir l'offre de {entreprise}", { entreprise: candidature.entreprise })}
                            title={t("Voir l'offre")}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <a
                              href={candidature.lienOffre}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="size-4 text-muted-foreground" />
                            </a>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("Supprimer la candidature {entreprise}", { entreprise: candidature.entreprise })}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSupprimer(candidature);
                          }}
                        >
                          <Trash2 className="size-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {/* Commentaire (champ « Notes ») : seconde ligne, seulement
                      s'il y en a un. 2 lignes maximum, texte complet au survol. */}
                  {commentaire && (
                    <TableRow
                      onClick={() => onModifier(candidature)}
                      data-state={estCochee ? "selected" : undefined}
                      className={cn(
                        "cursor-pointer",
                        estCochee
                          ? "bg-accent/30 hover:bg-accent/50"
                          : "[tr:hover+&]:bg-muted/50",
                      )}
                    >
                      {/* Cellule vide sous la case : prolonge l'accent de relance. */}
                      <TableCell className={cn("p-0", accentRelance)} />
                      <TableCell
                        colSpan={colonnes.length + 1}
                        className="pt-0 whitespace-normal"
                      >
                        {/* « w-0 min-w-full » : un long texte n'élargit pas
                            les colonnes du tableau. */}
                        <p
                          title={commentaire}
                          className="line-clamp-2 w-0 min-w-full text-xs wrap-anywhere text-muted-foreground"
                        >
                          {commentaire}
                        </p>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}
